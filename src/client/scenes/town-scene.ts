import Phaser from "phaser";
import type { Room } from "@colyseus/sdk";
import { CROPS } from "../../shared/crops.js";
import { ServerMessages, type Ack, type CharacterAppearance } from "../../shared/protocol.js";
import {
  animKey,
  appearanceCacheKey,
  ensureCharacterTexture,
  parseAppearanceJson,
  type FacingDir,
} from "../game/character-sprite-baker.js";
import {
  cropSlugFromId,
  frontTileOf,
  getActionTargetTiles,
  resolvePrimaryAction,
  type FarmTileView,
} from "../game/game-hud-model.js";
import {
  PROP_SPRITES,
  allWorldSpritesheets,
  resolveLotBuilding,
  type BuildingsManifest,
} from "../game/world-sprites.js";

export type TownSceneData = {
  room: Room;
  localName: string;
  localAppearance: CharacterAppearance;
  getSelectedItemId?: () => string | null;
  onZoneChange?: (zone: string) => void;
  onAck?: (ack: Ack) => void;
  onStaminaTick?: () => void;
  onReady?: () => void;
};

type RemotePlayerState = {
  name?: string;
  appearance?: string;
  zone: string;
  x: number;
  y: number;
  level?: number;
  facing?: string;
  moving?: boolean;
  sprinting?: boolean;
  away?: boolean;
};

type PlayerAvatar = {
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Ellipse;
  label: Phaser.GameObjects.Text;
  textureKey: string;
  appearanceKey: string;
  baking: boolean;
  lastAnim: string;
};

const LAYER_DEPTHS: Record<string, number> = {
  Ground: 0,
  Water: 1,
  Snow: 2,
  Walls: 3,
  Bridge: 20,
  Above: 50,
};

const ZONE_LABELS: Record<string, string> = {
  "town-plaza": "จัตุรัสกลางเมือง",
  "town-civic": "ย่านศาลากลาง",
  "town-docks": "ท่าเรือ",
  "farm-lane-1": "ซอยฟาร์ม 1",
  beach: "ชายหาด",
  mountain: "ภูเขา",
};

export function formatZoneLabel(zone: string): string {
  if (!zone) return "กำลังเข้าสู่หมู่บ้าน...";
  if (ZONE_LABELS[zone]) return ZONE_LABELS[zone]!;
  if (zone.startsWith("interior-")) return `ภายในอาคาร (${zone.replace("interior-", "")})`;
  return zone;
}

type RemoteGroundItemState = {
  zone: string;
  tx: number;
  ty: number;
  itemId: string;
  qty: number;
  rotten?: boolean;
  level?: number;
};

type GroundMarker = {
  container: Phaser.GameObjects.Container;
  badge: Phaser.GameObjects.Rectangle;
  qtyText: Phaser.GameObjects.Text;
};

type TiledObject = {
  name?: string;
  type?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  visible?: boolean;
};

type TiledLayer = {
  name?: string;
  type?: string;
  visible?: boolean;
  objects?: TiledObject[];
};

let cachedGroundTileset: Record<string, unknown> | null = null;
let cachedBuildingsManifest: BuildingsManifest | null = null;
const fetchedMaps = new Map<string, Record<string, unknown>>();

async function loadBuildingsManifest(): Promise<BuildingsManifest> {
  if (cachedBuildingsManifest) return cachedBuildingsManifest;
  const res = await fetch("/game/maps/buildings.json");
  if (!res.ok) throw new Error(`Failed to load buildings.json (${res.status})`);
  cachedBuildingsManifest = (await res.json()) as BuildingsManifest;
  return cachedBuildingsManifest;
}

async function loadHydratedMap(zone: string): Promise<Record<string, unknown>> {
  const existing = fetchedMaps.get(zone);
  if (existing) return existing;

  if (!cachedGroundTileset) {
    const tsRes = await fetch("/game/tiles/ground.tsj");
    if (!tsRes.ok) throw new Error(`Failed to load ground.tsj (${tsRes.status})`);
    cachedGroundTileset = (await tsRes.json()) as Record<string, unknown>;
  }

  const mapRes = await fetch(`/game/maps/${zone}.tmj`);
  if (!mapRes.ok) throw new Error(`Failed to load map ${zone}.tmj (${mapRes.status})`);
  const mapJson = (await mapRes.json()) as Record<string, unknown> & {
    tilesets?: Array<Record<string, unknown>>;
  };

  if (Array.isArray(mapJson.tilesets)) {
    mapJson.tilesets = mapJson.tilesets.map((ts) => {
      if (typeof ts.source === "string" && ts.source.includes("ground.tsj")) {
        return {
          ...cachedGroundTileset,
          firstgid: ts.firstgid ?? 1,
        };
      }
      return ts;
    });
  }

  fetchedMaps.set(zone, mapJson);
  return mapJson;
}

function normalizeFacing(raw?: string): FacingDir {
  if (raw === "up" || raw === "down" || raw === "left" || raw === "right") return raw;
  return "down";
}

export class TownScene extends Phaser.Scene {
  static readonly KEY = "TownScene";

  private room!: Room;
  private localName = "";
  private localAppearance!: CharacterAppearance;
  private getSelectedItemId?: () => string | null;
  private onZoneChange?: (zone: string) => void;
  private onAck?: (ack: Ack) => void;
  private onStaminaTick?: () => void;
  private onReady?: () => void;

  private activeZone = "";
  private loadingZone = "";
  private localAvatarReady = false;
  private readySignaled = false;
  private currentMap?: Phaser.Tilemaps.Tilemap;
  private mapLayers: Phaser.Tilemaps.TilemapLayer[] = [];
  private worldObjects: Phaser.GameObjects.GameObject[] = [];
  private groundMarkers = new Map<string, GroundMarker>();
  private farmTiles = new Map<string, FarmTileView>();
  private farmVisuals = new Map<string, { soil: Phaser.GameObjects.Image; crop?: Phaser.GameObjects.Image }>();
  private targetCursors: Phaser.GameObjects.Rectangle[] = [];
  private farmPollTimer?: Phaser.Time.TimerEvent;
  private reqSeq = 0;

  private avatars = new Map<string, PlayerAvatar>();
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd?: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
    E: Phaser.Input.Keyboard.Key;
    SPACE: Phaser.Input.Keyboard.Key;
    SHIFT: Phaser.Input.Keyboard.Key;
  };
  private lastInput = { dx: 0, dy: 0, sprint: false };
  private dustCooldownMs = 0;
  private sprintHudRefreshMs = 0;
  private wasLocalSprinting = false;
  private blurHandler = () => this.sendMove(0, 0, false);

  constructor() {
    super(TownScene.KEY);
  }

  init(data: TownSceneData) {
    this.room = data.room;
    this.localName = data.localName;
    this.localAppearance = data.localAppearance;
    this.getSelectedItemId = data.getSelectedItemId;
    this.onZoneChange = data.onZoneChange;
    this.onAck = data.onAck;
    this.onStaminaTick = data.onStaminaTick;
    this.onReady = data.onReady;
    this.activeZone = "";
    this.loadingZone = "";
    this.localAvatarReady = false;
    this.readySignaled = false;
    this.lastInput = { dx: 0, dy: 0, sprint: false };
    this.dustCooldownMs = 0;
    this.sprintHudRefreshMs = 0;
    this.wasLocalSprinting = false;
  }

  preload() {
    if (!this.textures.exists("tiles-ground")) {
      this.load.image("tiles-ground", "/game/tiles/ground.png");
    }
    if (!this.textures.exists("tiles-ground-sheet")) {
      this.load.spritesheet("tiles-ground-sheet", "/game/tiles/ground.png", {
        frameWidth: 32,
        frameHeight: 32,
      });
    }
    if (!this.textures.exists("nature-ground-decals")) {
      this.load.spritesheet("nature-ground-decals", "/game/sprites/nature/ground-decals.png", {
        frameWidth: 32,
        frameHeight: 32,
      });
    }
    for (const spec of allWorldSpritesheets()) {
      if (!this.textures.exists(spec.key)) {
        this.load.spritesheet(spec.key, spec.url, {
          frameWidth: spec.frameWidth,
          frameHeight: spec.frameHeight,
        });
      }
    }
    for (const crop of CROPS) {
      const slug = crop.nameEn.toLowerCase().replace(/\s+/g, "-");
      const key = `crop-stage:${slug}`;
      if (!this.textures.exists(key)) {
        this.load.spritesheet(key, `/game/sprites/crops/${slug}-stages.png`, {
          frameWidth: 32,
          frameHeight: crop.tall ? 64 : 32,
        });
      }
    }
  }

  create() {
    this.cameras.main.setBackgroundColor("#6a9453");
    this.cameras.main.setZoom(2);
    this.cameras.main.setRoundPixels(true);

    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.wasd = {
        W: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        A: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        S: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
        D: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
        E: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E),
        SPACE: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
        SHIFT: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT),
      };
    }

    this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      if (pointer.leftButtonDown()) this.triggerPrimaryAction();
    });

    this.room.onMessage(ServerMessages.ack, (ack: Ack) => {
      if (!this.scene.isActive(TownScene.KEY)) return;
      this.onAck?.(ack);
      if (ack.ok && ack.name.startsWith("farm.") && this.activeZone) {
        void this.refreshFarmTiles(this.activeZone);
      }
    });

    this.farmPollTimer = this.time.addEvent({
      delay: 5_000,
      loop: true,
      callback: () => {
        if (this.activeZone) void this.refreshFarmTiles(this.activeZone);
      },
    });

    window.addEventListener("blur", this.blurHandler);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.cleanup());
    this.events.once(Phaser.Scenes.Events.DESTROY, () => this.cleanup());

    // Pre-bake local player's customized 4×6 character sheet immediately
    void ensureCharacterTexture(this, this.localAppearance);
  }

  public handleVisibilityResume() {
    if (!this.scene.isActive(TownScene.KEY)) return;
    this.sendMove(0, 0);
    this.cameras.main.setRoundPixels(true);
    const myAv = this.avatars.get(this.room?.sessionId);
    if (myAv) {
      this.cameras.main.centerOn(myAv.sprite.x, myAv.sprite.y);
    }
    if (this.activeZone) {
      void this.refreshFarmTiles(this.activeZone);
    }
  }

  private maybeSignalReady() {
    if (this.readySignaled || !this.activeZone || !this.localAvatarReady) return;
    this.readySignaled = true;
    const myAv = this.avatars.get(this.room?.sessionId);
    if (myAv) {
      this.cameras.main.centerOn(myAv.sprite.x, myAv.sprite.y);
    }
    this.onReady?.();
  }

  private cleanup() {
    window.removeEventListener("blur", this.blurHandler);
    this.farmPollTimer?.remove(false);
    this.farmPollTimer = undefined;
    for (const c of this.targetCursors) c.destroy();
    this.targetCursors = [];
    this.sendMove(0, 0, false);
    for (const av of this.avatars.values()) {
      av.sprite.destroy();
      av.shadow.destroy();
      av.label.destroy();
    }
    this.avatars.clear();
    for (const gm of this.groundMarkers.values()) {
      gm.container.destroy();
    }
    this.groundMarkers.clear();
    this.clearFarmVisuals();
    this.clearMap();
  }

  private clearFarmVisuals() {
    for (const v of this.farmVisuals.values()) {
      v.soil.destroy();
      v.crop?.destroy();
    }
    this.farmVisuals.clear();
    this.farmTiles.clear();
  }

  private async refreshFarmTiles(zone: string) {
    try {
      const res = await fetch(`/api/farm/tiles?zone=${encodeURIComponent(zone)}`, { credentials: "same-origin" });
      if (!res.ok) return;
      const body = (await res.json()) as { ok?: boolean; tiles?: FarmTileView[] };
      if (!body.ok || !Array.isArray(body.tiles) || !this.scene.isActive(TownScene.KEY) || this.activeZone !== zone) return;

      const seen = new Set<string>();
      for (const t of body.tiles) {
        const key = `${t.tx},${t.ty}`;
        seen.add(key);
        this.farmTiles.set(key, t);

        const cx = t.tx * 32 + 16;
        const cy = t.ty * 32 + 16;
        const soilFrame = t.watered ? 13 : 12;

        let vis = this.farmVisuals.get(key);
        if (!vis) {
          const soil = this.add.image(cx, cy, "tiles-ground-sheet", soilFrame).setDepth(3.2);
          vis = { soil };
          this.farmVisuals.set(key, vis);
        } else {
          vis.soil.setFrame(soilFrame).setPosition(cx, cy);
        }

        if (t.cropId) {
          const slug = cropSlugFromId(t.cropId);
          const texKey = slug ? `crop-stage:${slug}` : "";
          if (texKey && this.textures.exists(texKey)) {
            const totalFrames = Math.max(1, this.textures.get(texKey).frameTotal - 1);
            const frame = t.ready ? totalFrames - 1 : Math.min(totalFrames - 1, Math.floor(t.progress * totalFrames));
            const footY = t.ty * 32 + 30;
            if (!vis.crop) {
              vis.crop = this.add
                .image(cx, footY, texKey, frame)
                .setOrigin(0.5, 1)
                .setDepth(10 + footY * 0.001);
            } else {
              vis.crop.setTexture(texKey, frame).setPosition(cx, footY).setDepth(10 + footY * 0.001);
            }
            vis.crop.setTint(t.withered ? 0x7a6a52 : 0xffffff);
          }
        } else if (vis.crop) {
          vis.crop.destroy();
          vis.crop = undefined;
        }
      }

      for (const [key, vis] of this.farmVisuals) {
        if (!seen.has(key)) {
          vis.soil.destroy();
          vis.crop?.destroy();
          this.farmVisuals.delete(key);
          this.farmTiles.delete(key);
        }
      }
    } catch {
      // Non-fatal: next poll or action ack will refresh tiles
    }
  }

  private triggerPrimaryAction() {
    const activeTag = document.activeElement?.tagName;
    if (activeTag === "INPUT" || activeTag === "TEXTAREA") return;
    const playersMap = (this.room?.state as { players?: Map<string, RemotePlayerState> } | undefined)?.players;
    const me = playersMap?.get(this.room.sessionId);
    if (!me) return;

    const target = frontTileOf(me.x, me.y, normalizeFacing(me.facing));
    const tile = this.farmTiles.get(`${target.tileX},${target.tileY}`) ?? null;
    const groundMap = (this.room.state as { ground?: Map<string, RemoteGroundItemState> }).ground;
    let hasGround = false;
    groundMap?.forEach((g) => {
      if (g.zone === this.activeZone && g.tx === target.tileX && g.ty === target.tileY) hasGround = true;
    });

    const selectedItemId = this.getSelectedItemId?.() ?? null;
    const planned = resolvePrimaryAction(selectedItemId, target, tile, hasGround);
    if (!planned) return;
    const reqId = ++this.reqSeq;
    try {
      this.room.send(planned.type, { reqId, data: planned.payload });
    } catch {
      // Ignore if socket closed
    }
  }

  private clearMap() {
    for (const obj of this.worldObjects) obj.destroy();
    this.worldObjects = [];
    for (const layer of this.mapLayers) layer.destroy();
    this.mapLayers = [];
    this.currentMap?.destroy();
    this.currentMap = undefined;
  }

  private populateGroundDecals(zone: string, map: Phaser.Tilemaps.Tilemap) {
    if (zone.startsWith("interior-") || !this.textures.exists("nature-ground-decals")) return;
    const groundLayer = map.getLayer("Ground");
    if (!groundLayer) return;

    let seed = 0;
    for (let i = 0; i < zone.length; i++) seed = (seed * 31 + zone.charCodeAt(i)) | 0;

    for (let ty = 1; ty < map.height - 1; ty++) {
      for (let tx = 1; tx < map.width - 1; tx++) {
        const tile = groundLayer.data[ty]?.[tx];
        if (!tile) continue;
        // Deterministic hash per (zone, tx, ty)
        const h = Math.imul(tx * 73856093 ^ ty * 19349663 ^ seed, 2654435761) >>> 0;
        const roll = h % 100;
        let frame = -1;
        // Pure grass tiles (0..2 in ground.tsj): lightly sprinkle grass tufts, clovers, daisies, wildflowers
        if (tile.index >= 1 && tile.index <= 3 && roll < 7) {
          frame = (h >>> 8) % 4; // 0: grass tuft, 1: clover, 2: daisies, 3: wildflowers
        } else if (tile.index >= 4 && tile.index <= 6 && roll < 5) {
          // Pure dirt tiles (3..5 in ground.tsj -> GID 4..6): pebbles
          frame = 4;
        }
        if (frame >= 0) {
          const decal = this.add
            .image(tx * 32 + 16, ty * 32 + 16, "nature-ground-decals", frame)
            .setDepth(0.8)
            .setAlpha(0.92);
          this.worldObjects.push(decal);
        }
      }
    }
  }

  private populateZoneObjects(zone: string, mapData: Record<string, unknown>, manifest: BuildingsManifest) {
    const layers = Array.isArray(mapData.layers) ? (mapData.layers as TiledLayer[]) : [];

    // 1) Exterior buildings from Zones (`type === "lot"`) via buildings.json + farm-lane player houses
    const zonesLayer = layers.find((l) => l.name === "Zones" && l.type === "objectgroup");
    for (const obj of zonesLayer?.objects ?? []) {
      if (obj.visible === false || obj.type !== "lot" || !obj.name) continue;
      const spec = resolveLotBuilding(manifest, zone, obj.name);
      if (!spec || !this.textures.exists(spec.key)) continue;
      const footX = (obj.x ?? 0) + (obj.width ?? spec.frameWidth) / 2;
      const footY = (obj.y ?? 0) + (obj.height ?? 96);
      const img = this.add
        .image(footX, footY, spec.key, spec.frame)
        .setOrigin(0.5, 1)
        .setDepth(10 + footY * 0.001);
      this.worldObjects.push(img);
    }

    // 2) Exterior nature & town props from Props objectgroup (unmapped props like #266 fence/stall-empty skip cleanly)
    const propsLayer = layers.find((l) => l.name === "Props" && l.type === "objectgroup");
    for (const obj of propsLayer?.objects ?? []) {
      if (obj.visible === false || !obj.name) continue;
      const spec = PROP_SPRITES[obj.name];
      if (!spec || !this.textures.exists(spec.key)) continue;
      const footX = (obj.x ?? 0) + (obj.width || 32) / 2;
      const footY = (obj.y ?? 0) + (obj.height || 32);
      const depth = spec.flat ? 4 : 10 + footY * 0.001;
      const img = this.add
        .image(footX, footY, spec.key, spec.frame)
        .setOrigin(0.5, 1)
        .setDepth(depth);
      this.worldObjects.push(img);
    }
  }

  private async switchZone(zone: string) {
    if (!zone || zone === this.activeZone || zone === this.loadingZone) return;
    this.loadingZone = zone;
    try {
      const [mapData, manifest] = await Promise.all([loadHydratedMap(zone), loadBuildingsManifest()]);
      if (!this.scene.isActive(TownScene.KEY) || this.loadingZone !== zone) return;

      this.clearMap();
      const cacheKey = `tmj:${zone}`;
      if (!this.cache.tilemap.exists(cacheKey)) {
        this.cache.tilemap.add(cacheKey, {
          format: Phaser.Tilemaps.Formats.TILED_JSON,
          data: mapData,
        });
      }

      const map = this.make.tilemap({ key: cacheKey });
      const tileset = map.addTilesetImage("ground", "tiles-ground");
      if (tileset) {
        for (const layerData of map.layers) {
          if (!layerData.visible) continue;
          const layer = map.createLayer(layerData.name, tileset, 0, 0);
          if (layer) {
            layer.setDepth(LAYER_DEPTHS[layerData.name] ?? 5);
            this.mapLayers.push(layer);
          }
        }
      }
      this.currentMap = map;
      this.clearFarmVisuals();
      this.populateGroundDecals(zone, map);
      this.populateZoneObjects(zone, mapData, manifest);
      const wasReady = this.readySignaled;
      this.activeZone = zone;
      this.cameras.main.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
      if (wasReady) {
        this.cameras.main.fadeIn(160, 34, 24, 16);
      }
      this.onZoneChange?.(zone);
      void this.refreshFarmTiles(zone);
      this.maybeSignalReady();
    } catch (err) {
      console.error(`Failed to render zone "${zone}":`, err);
    } finally {
      if (this.loadingZone === zone) this.loadingZone = "";
    }
  }

  private sendMove(dx: -1 | 0 | 1, dy: -1 | 0 | 1, sprint = false) {
    const wantsSprint = Boolean(sprint && (dx !== 0 || dy !== 0));
    if (dx === this.lastInput.dx && dy === this.lastInput.dy && wantsSprint === this.lastInput.sprint) return;
    this.lastInput = { dx, dy, sprint: wantsSprint };
    try {
      this.room?.send("movement.move", {
        reqId: ++this.reqSeq,
        data: wantsSprint ? { dx, dy, sprint: true } : { dx, dy },
      });
    } catch {
      // Ignore if room already closed during transition
    }
  }

  private pollMovementInput() {
    // Do not hijack keys if the user is typing in an input element
    const activeTag = document.activeElement?.tagName;
    if (activeTag === "INPUT" || activeTag === "TEXTAREA") {
      this.sendMove(0, 0, false);
      return;
    }

    let dx: -1 | 0 | 1 = 0;
    let dy: -1 | 0 | 1 = 0;
    const left = this.cursors?.left.isDown || this.wasd?.A.isDown;
    const right = this.cursors?.right.isDown || this.wasd?.D.isDown;
    const up = this.cursors?.up.isDown || this.wasd?.W.isDown;
    const down = this.cursors?.down.isDown || this.wasd?.S.isDown;
    const sprint = Boolean(this.wasd?.SHIFT.isDown || this.cursors?.shift.isDown);

    if (left && !right) dx = -1;
    else if (right && !left) dx = 1;
    if (up && !down) dy = -1;
    else if (down && !up) dy = 1;

    this.sendMove(dx, dy, sprint);
  }

  private spawnSprintDust(x: number, y: number, depth: number) {
    const ox = (Math.random() - 0.5) * 10;
    const puff = this.add.circle(x + ox, y - 2, 3, 0xe8dcc2, 0.72).setDepth(depth - 0.08);
    this.tweens.add({
      targets: puff,
      y: y - 9,
      scale: 1.6,
      alpha: 0,
      duration: 280,
      ease: "Quad.easeOut",
      onComplete: () => puff.destroy(),
    });
  }

  private updateTargetCursors(me: RemotePlayerState | undefined) {
    if (!me) {
      for (const c of this.targetCursors) c.setVisible(false);
      return;
    }
    const facing = normalizeFacing(me.facing);
    const front = frontTileOf(me.x, me.y, facing);
    const tile = this.farmTiles.get(`${front.tileX},${front.tileY}`) ?? null;
    const groundMap = (this.room.state as { ground?: Map<string, RemoteGroundItemState> }).ground;
    let hasGround = false;
    groundMap?.forEach((g) => {
      if (g.zone === this.activeZone && g.tx === front.tileX && g.ty === front.tileY) hasGround = true;
    });

    const selectedItemId = this.getSelectedItemId?.() ?? null;
    const highlight = getActionTargetTiles(selectedItemId, facing, front, tile, hasGround);

    while (this.targetCursors.length < highlight.tiles.length) {
      this.targetCursors.push(
        this.add.rectangle(0, 0, 30, 30, 0xfff3c4, 0.14).setStrokeStyle(1.5, 0xffdf7a, 0.85).setDepth(6).setVisible(false),
      );
    }

    const fill = highlight.mode === "interact" ? 0xaef28a : 0xfff3c4;
    const stroke = highlight.mode === "interact" ? 0x7be055 : 0xffdf7a;

    for (let i = 0; i < this.targetCursors.length; i++) {
      const rect = this.targetCursors[i]!;
      const t = highlight.tiles[i];
      if (!t || highlight.mode === "none") {
        rect.setVisible(false);
      } else {
        rect
          .setPosition(t.tileX * 32 + 16, t.tileY * 32 + 16)
          .setFillStyle(fill, 0.14)
          .setStrokeStyle(1.5, stroke, 0.85)
          .setVisible(true);
      }
    }
  }

  private ensureAvatar(sessionId: string, state: RemotePlayerState, isLocal: boolean) {
    const appearance = isLocal
      ? this.localAppearance
      : parseAppearanceJson(state.appearance);
    const appKey = appearanceCacheKey(appearance);
    const displayName = (state.name && state.name.trim()) || (isLocal ? this.localName : "ชาวบ้าน");

    let av = this.avatars.get(sessionId);
    if (!av) {
      const shadow = this.add.ellipse(state.x, state.y - 2, 22, 9, 0x201812, 0.32).setOrigin(0.5);
      // Anchor sprite feet (bottom-center of 64×64 cell) right onto server's (x, y) foot point
      const sprite = this.add.sprite(state.x, state.y, "tiles-ground", 0).setOrigin(0.5, 0.95);
      sprite.setVisible(false);

      const label = this.add
        .text(state.x, state.y - 50, displayName, {
          fontFamily: "var(--font-ui), system-ui, -apple-system, sans-serif",
          fontSize: "8px",
          fontStyle: "bold",
          color: isLocal ? "#fff9e6" : "#f2e8d5",
          stroke: "#2b1b12",
          strokeThickness: 2,
          resolution: 4,
        })
        .setOrigin(0.5, 1);

      av = {
        sprite,
        shadow,
        label,
        textureKey: "",
        appearanceKey: appKey,
        baking: false,
        lastAnim: "",
      };
      this.avatars.set(sessionId, av);

      if (isLocal) {
        this.cameras.main.startFollow(sprite, true, 0.16, 0.16);
      }
    }

    if (av.label.text !== displayName) {
      av.label.setText(displayName);
    }

    if (av.textureKey !== appKey && !av.baking) {
      av.appearanceKey = appKey;
      av.baking = true;
      void ensureCharacterTexture(this, appearance).then((texKey) => {
        const current = this.avatars.get(sessionId);
        if (!current || !this.scene.isActive(TownScene.KEY)) return;
        current.baking = false;
        current.textureKey = texKey;
        current.sprite.setTexture(texKey, 0);
        current.sprite.setVisible(true);
        current.lastAnim = "";
        if (isLocal) {
          this.localAvatarReady = true;
          this.maybeSignalReady();
        }
      });
    }

    return av;
  }

  update(_time: number, delta: number) {
    if (!this.room?.state) return;

    this.pollMovementInput();

    const playersMap = (this.room.state as { players?: Map<string, RemotePlayerState> }).players;
    if (!playersMap || typeof playersMap.forEach !== "function") return;

    if (this.wasd && (Phaser.Input.Keyboard.JustDown(this.wasd.SPACE) || Phaser.Input.Keyboard.JustDown(this.wasd.E))) {
      this.triggerPrimaryAction();
    }

    const mySessionId = this.room.sessionId;
    const myPlayer = playersMap.get(mySessionId);
    if (myPlayer?.zone && myPlayer.zone !== this.activeZone) {
      void this.switchZone(myPlayer.zone);
    }
    this.updateTargetCursors(myPlayer);

    const isLocalSprinting = Boolean(myPlayer?.sprinting && myPlayer?.moving);
    if (isLocalSprinting) {
      this.sprintHudRefreshMs += delta;
      if (this.sprintHudRefreshMs >= 800) {
        this.sprintHudRefreshMs = 0;
        this.onStaminaTick?.();
      }
    } else if (this.wasLocalSprinting) {
      this.sprintHudRefreshMs = 0;
      this.onStaminaTick?.();
    }
    this.wasLocalSprinting = isLocalSprinting;
    this.dustCooldownMs = Math.max(0, this.dustCooldownMs - delta);
    const viewZone = this.activeZone || myPlayer?.zone || "";
    const lerpAlpha = Math.min(1, (delta / 1000) * 16);
    const seen = new Set<string>();

    playersMap.forEach((p, sid) => {
      if (viewZone && p.zone !== viewZone) return;
      seen.add(sid);

      const isLocal = sid === mySessionId;
      const av = this.ensureAvatar(sid, p, isLocal);

      // Snap if far (zone transition / spawn), smooth-lerp during normal walking
      const distSq = (av.sprite.x - p.x) ** 2 + (av.sprite.y - p.y) ** 2;
      if (distSq > 96 * 96) {
        av.sprite.setPosition(p.x, p.y);
      } else {
        av.sprite.x += (p.x - av.sprite.x) * lerpAlpha;
        av.sprite.y += (p.y - av.sprite.y) * lerpAlpha;
      }

      const baseDepth = (p.level ?? 0) >= 1 ? 30 : 10;
      const depth = baseDepth + av.sprite.y * 0.001;
      av.shadow.setPosition(av.sprite.x, av.sprite.y - 2).setDepth(depth - 0.05);
      av.sprite.setDepth(depth).setAlpha(p.away ? 0.55 : 1);
      av.label.setPosition(av.sprite.x, av.sprite.y - 50).setDepth(depth + 0.1).setAlpha(p.away ? 0.65 : 1);

      if (av.textureKey) {
        const nextAnim = animKey(av.textureKey, Boolean(p.moving) && !p.away, normalizeFacing(p.facing));
        if (av.lastAnim !== nextAnim && this.anims.exists(nextAnim)) {
          av.sprite.play(nextAnim, true);
          av.lastAnim = nextAnim;
        }
        av.sprite.anims.timeScale = p.sprinting && p.moving ? 1.45 : 1;
        if (p.sprinting && p.moving && !p.away && this.dustCooldownMs <= 0) {
          this.spawnSprintDust(av.sprite.x, av.sprite.y, depth);
          this.dustCooldownMs = 150;
        }
      }
    });

    // Remove avatars that left the room or switched to another zone
    for (const [sid, av] of this.avatars) {
      if (!seen.has(sid)) {
        av.sprite.destroy();
        av.shadow.destroy();
        av.label.destroy();
        this.avatars.delete(sid);
      }
    }

    // Sync dropped ground items in the current zone
    this.syncGroundItems(viewZone);
  }

  private syncGroundItems(viewZone: string) {
    const groundMap = (this.room.state as { ground?: Map<string, RemoteGroundItemState> }).ground;
    const seenGround = new Set<string>();

    if (groundMap && typeof groundMap.forEach === "function") {
      groundMap.forEach((g, id) => {
        if (viewZone && g.zone !== viewZone) return;
        seenGround.add(id);
        const gx = g.tx * 32 + 16;
        const gy = g.ty * 32 + 20;
        const depth = ((g.level ?? 0) >= 1 ? 30 : 10) + gy * 0.001 - 0.02;

        let marker = this.groundMarkers.get(id);
        if (!marker) {
          const badge = this.add
            .rectangle(0, 0, 14, 14, g.rotten ? 0x6f7d3a : 0xe5b85c)
            .setStrokeStyle(2, 0x3b2314);
          const qtyText = this.add
            .text(0, -10, g.qty > 1 ? String(g.qty) : "", {
              fontFamily: "system-ui, sans-serif",
              fontSize: "9px",
              fontStyle: "bold",
              color: "#fff8e1",
              stroke: "#2b1b12",
              strokeThickness: 2,
              resolution: 2,
            })
            .setOrigin(0.5, 1);
          const container = this.add.container(gx, gy, [badge, qtyText]).setDepth(depth);
          marker = { container, badge, qtyText };
          this.groundMarkers.set(id, marker);
        } else {
          marker.container.setPosition(gx, gy).setDepth(depth);
          marker.badge.setFillStyle(g.rotten ? 0x6f7d3a : 0xe5b85c);
          const nextQty = g.qty > 1 ? String(g.qty) : "";
          if (marker.qtyText.text !== nextQty) marker.qtyText.setText(nextQty);
        }
      });
    }

    for (const [id, marker] of this.groundMarkers) {
      if (!seenGround.has(id)) {
        marker.container.destroy();
        this.groundMarkers.delete(id);
      }
    }
  }
}
