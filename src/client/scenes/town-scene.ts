import Phaser from "phaser";
import type { Room } from "@colyseus/sdk";
import { BALANCE } from "../../shared/balance-config.js";
import { CROPS } from "../../shared/crops.js";
import { WILD_NODES } from "../../shared/foraging.js";
import { STORE_IDS, type StoreId } from "../../shared/inventory.js";
import type { Season } from "../../shared/items.js";
import { ServerMessages, type Ack, type CharacterAppearance } from "../../shared/protocol.js";
import { audioEngine } from "../game/audio-engine.js";
import { computeAtmosphere, type AtmosphereState } from "../game/economy-model.js";
import { formatPlotOwnerLabel } from "../game/crime-farm-model.js";
import { TOWN_NPCS, type TownNpcDef, type TownNpcId } from "../game/town-npcs.js";

export type CrimeSceneEvent =
  | { kind: "steal-requested"; targetKind: "crop" | "shippingBin"; tileX: number; tileY: number }
  | { kind: "raid-alert"; zone: string; plot: number; target: "crop" | "shippingBin" }
  | { kind: "raid-ended"; zone: string; plot: number }
  | { kind: "cast-ended"; reason: string }
  | { kind: "swatted" };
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
import {
  parseGroundTilesetMeta,
  renderZoneMinimapDataUrl,
  type GroundTilesetMeta,
  type MinimapSnapshot,
} from "../game/minimap-builder.js";
import {
  isNearClosedShopSign,
  isShopClosedSignVisible,
  rowboatFrameForFacing,
  SHOP_CLOSED_SIGN_DEF,
} from "./town-scene-data.js";
import {
  isOutdoorWorldZone,
  parseWorldLayout,
  selectVisibleOutdoorZones,
  toWorldCoords,
  worldYDepth,
  zoneOffset,
  type WorldLayout,
} from "../game/world-layout.js";

export type AdminInspectorState = {
  active: boolean;
  zone: string;
  zoom: number;
  showOverlay: boolean;
};

export type TownSceneData = {
  room: Room;
  localName: string;
  localAppearance: CharacterAppearance;
  getSelectedItemId?: () => string | null;
  onZoneChange?: (zone: string) => void;
  onAck?: (ack: Ack) => void;
  onStaminaTick?: () => void;
  onMinimapUpdate?: (snap: MinimapSnapshot) => void;
  onAdminStateChange?: (state: AdminInspectorState) => void;
  onHotbarWheel?: (delta: -1 | 1) => void;
  onOpenStore?: (target: { storeKind: StoreId; tileX: number; tileY: number }) => void;
  onOpenShop?: () => void;
  onTalkNpc?: (npcId: TownNpcId) => void;
  onFrontTileChange?: (tile: FarmTileView | null) => void;
  onCrimeEvent?: (ev: CrimeSceneEvent) => void;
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
let cachedGroundMeta: GroundTilesetMeta | null = null;
let cachedBuildingsManifest: BuildingsManifest | null = null;
let cachedWorldLayout: WorldLayout | null = null;
const fetchedMaps = new Map<string, Record<string, unknown>>();
const minimapUrlCache = new Map<string, string>();

async function loadWorldLayout(): Promise<WorldLayout> {
  if (cachedWorldLayout) return cachedWorldLayout;
  const res = await fetch("/game/maps/town.world");
  if (!res.ok) throw new Error(`Failed to load town.world (${res.status})`);
  cachedWorldLayout = parseWorldLayout((await res.json()) as Record<string, unknown>);
  return cachedWorldLayout;
}

type StreetLampGlow = {
  sprite?: Phaser.GameObjects.Image;
  footX: number;
  footY: number;
  outer: Phaser.GameObjects.Arc;
  inner: Phaser.GameObjects.Arc;
};

function resolveLampVisual(zone: string, winter: boolean, lit: boolean): { frame: number; glowDx: number; glowDy: number } {
  const litOffset = lit ? 1 : 0;
  if (zone === "town-plaza") {
    return winter
      ? { frame: 4 + litOffset, glowDx: 0, glowDy: -74 } // Double-headed wrought-iron plaza lamppost (snow)
      : { frame: 0 + litOffset, glowDx: 0, glowDy: -76 }; // Classic wrought-iron town lamppost
  }
  if (zone === "town-civic") {
    return winter
      ? { frame: 2 + litOffset, glowDx: 0, glowDy: -76 } // Tall slender iron park lamppost (snow)
      : { frame: 0 + litOffset, glowDx: 0, glowDy: -76 }; // Classic wrought-iron town lamppost
  }
  if (zone === "mountain") {
    return winter
      ? { frame: 10 + litOffset, glowDx: 0, glowDy: -64 } // Wooden post lantern with snow-capped stone base
      : { frame: 8 + litOffset, glowDx: 18, glowDy: -58 }; // Rustic wooden hanging lantern post
  }
  // farm-lane-1, town-docks, beach — rustic wooden beam hanging lantern post
  return winter
    ? { frame: 6 + litOffset, glowDx: 18, glowDy: -58 } // Snow-capped wooden hanging lantern
    : { frame: 8 + litOffset, glowDx: 18, glowDy: -58 }; // Standard wooden hanging lantern
}

type MountedZoneChunk = {
  zone: string;
  ox: number;
  oy: number;
  map: Phaser.Tilemaps.Tilemap;
  mapData: Record<string, unknown>;
  layers: Phaser.Tilemaps.TilemapLayer[];
  worldObjects: Phaser.GameObjects.GameObject[];
  animatedTiles: Array<{ tile: Phaser.Tilemaps.Tile; frames: number[]; duration: number; firstgid: number }>;
  canalPoints: Array<{ x: number; y: number }>;
  fountainPoints: Array<{ x: number; y: number; depth: number }>;
  lampGlows: StreetLampGlow[];
};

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
    cachedGroundMeta = parseGroundTilesetMeta(cachedGroundTileset);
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
  private onMinimapUpdate?: (snap: MinimapSnapshot) => void;
  private onAdminStateChange?: (state: AdminInspectorState) => void;
  private onHotbarWheel?: (delta: -1 | 1) => void;
  private onOpenStore?: (target: { storeKind: StoreId; tileX: number; tileY: number }) => void;
  private onOpenShop?: () => void;
  private onTalkNpc?: (npcId: TownNpcId) => void;
  private onFrontTileChange?: (tile: FarmTileView | null) => void;
  private onCrimeEvent?: (ev: CrimeSceneEvent) => void;
  private onReady?: () => void;
  private lastInspectedTileSig = "";
  private plotSignLabels = new Map<string, Phaser.GameObjects.Text>();
  private landLevelsByPlot = new Map<string, number>();
  private landLevelsFetched = false;
  private lockedLandOverlays = new Map<string, Phaser.GameObjects.GameObject[]>();
  private clearedWildNodeIds = new Set<string>();
  private wildNodesFetched = false;
  private wildNodeSprites = new Map<string, Phaser.GameObjects.Image>();

  private atmosphere: AtmosphereState = computeAtmosphere("spring", 10, "sunny");
  private liveWorldAtmos: { season: Season; minuteOfDay: number; weather: string } = {
    season: "spring",
    minuteOfDay: 10,
    weather: "sunny",
  };
  private atmosPreview: { season: Season; minuteOfDay: number; weather: string } | null = null;
  private seasonTintRect?: Phaser.GameObjects.Rectangle;
  private ambientTintRect?: Phaser.GameObjects.Rectangle;
  private weatherParticles: Array<{
    obj: Phaser.GameObjects.Rectangle | Phaser.GameObjects.Arc;
    vx: number;
    vy: number;
    life: number;
    maxLife: number;
  }> = [];
  private weatherSpawnCooldownMs = 0;

  private activeZone = "";
  private activeMapData: Record<string, unknown> | null = null;
  private worldLayout: WorldLayout | null = null;
  private inOutdoorWorld = false;
  private mountedChunks = new Map<string, MountedZoneChunk>();
  private loadingChunks = new Set<string>();
  private chunkSyncCooldownMs = 0;
  private localAvatarReady = false;
  private readySignaled = false;
  private currentMap?: Phaser.Tilemaps.Tilemap;
  private tileAnimElapsed = 0;
  private canalFlowCooldownMs = 0;
  private fountainCooldownMs = 0;
  private minimapEmitCooldownMs = 0;
  private clickMoveTarget: { x: number; y: number } | null = null;
  private clickMoveMarker?: Phaser.GameObjects.Arc;
  private adminActive = false;
  private adminShowOverlay = true;
  private adminOverlayObjects: Phaser.GameObjects.GameObject[] = [];
  private adminDragStart: { x: number; y: number; scrollX: number; scrollY: number } | null = null;
  private groundMarkers = new Map<string, GroundMarker>();
  private boatSprites = new Map<string, Phaser.GameObjects.Image>();
  private npcActors = new Map<
    TownNpcId,
    {
      def: TownNpcDef;
      x: number;
      y: number;
      facing: FacingDir;
      wpIndex: number;
      pauseMs: number;
      sprite: Phaser.GameObjects.Sprite;
      shadow: Phaser.GameObjects.Ellipse;
      label: Phaser.GameObjects.Text;
      textureKey: string;
      baking: boolean;
      lastAnim: string;
    }
  >();
  private closedSignSprite?: Phaser.GameObjects.Image;
  private closedSignGlow?: Phaser.GameObjects.Ellipse;
  private closedSignLabel?: Phaser.GameObjects.Text;
  private closedSignMessageUntil = 0;
  private farmTiles = new Map<string, FarmTileView>();
  private farmVisuals = new Map<string, { soil: Phaser.GameObjects.Image; crop?: Phaser.GameObjects.Image }>();
  private targetCursors: Phaser.GameObjects.Rectangle[] = [];
  private farmPollTimer?: Phaser.Time.TimerEvent;
  private reqSeq = 0;

  private avatars = new Map<string, PlayerAvatar>();
  private actionMotion: { until: number; duration: number; facing: FacingDir } | null = null;
  private npcTalkPrompt?: Phaser.GameObjects.Text;
  private speechBubbles = new Map<string, { container: Phaser.GameObjects.Container; expiresAt: number }>();
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd?: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
    F: Phaser.Input.Keyboard.Key;
    R: Phaser.Input.Keyboard.Key;
    G: Phaser.Input.Keyboard.Key;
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
    this.onMinimapUpdate = data.onMinimapUpdate;
    this.onAdminStateChange = data.onAdminStateChange;
    this.onHotbarWheel = data.onHotbarWheel;
    this.onOpenStore = data.onOpenStore;
    this.onOpenShop = data.onOpenShop;
    this.onTalkNpc = data.onTalkNpc;
    this.onFrontTileChange = data.onFrontTileChange;
    this.onCrimeEvent = data.onCrimeEvent;
    this.onReady = data.onReady;
    this.lastInspectedTileSig = "";
    this.activeZone = "";
    this.activeMapData = null;
    this.inOutdoorWorld = false;
    this.loadingChunks.clear();
    this.chunkSyncCooldownMs = 0;
    this.localAvatarReady = false;
    this.readySignaled = false;
    this.adminActive = false;
    this.adminShowOverlay = true;
    this.adminDragStart = null;
    this.clickMoveTarget = null;
    this.lastInput = { dx: 0, dy: 0, sprint: false };
    this.dustCooldownMs = 0;
    this.canalFlowCooldownMs = 0;
    this.fountainCooldownMs = 0;
    this.minimapEmitCooldownMs = 0;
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
    if (!this.textures.exists("nature-tall-grass")) {
      this.load.spritesheet("nature-tall-grass", "/game/sprites/nature/tall-grass.png", {
        frameWidth: 32,
        frameHeight: 32,
      });
    }
    if (!this.textures.exists("nature-twig")) {
      this.load.spritesheet("nature-twig", "/game/sprites/nature/twig.png", {
        frameWidth: 32,
        frameHeight: 32,
      });
    }
    if (!this.textures.exists("nature-weeds")) {
      this.load.spritesheet("nature-weeds", "/game/sprites/nature/weeds.png", {
        frameWidth: 32,
        frameHeight: 32,
      });
    }
    if (!this.textures.exists("nature-tree-stump")) {
      this.load.image("nature-tree-stump", "/game/sprites/nature/tree-stump.png");
    }
    if (!this.textures.exists("items-tools")) {
      this.load.spritesheet("items-tools", "/game/sprites/items/tools.png", {
        frameWidth: 32,
        frameHeight: 32,
      });
    }
    if (!this.textures.exists("items-compost")) {
      this.load.image("items-compost", "/game/sprites/items/compost-bag.png");
    }
    if (!this.textures.exists("town:bridge-cozy")) {
      this.load.image("town:bridge-cozy", "/game/sprites/town/bridge-cozy.png");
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
      const iconKey = `crop-icon:${slug}`;
      if (!this.textures.exists(iconKey)) {
        this.load.spritesheet(iconKey, `/game/sprites/crops/${slug}-icons.png`, {
          frameWidth: 32,
          frameHeight: 32,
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
        F: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.F),
        R: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.R),
        G: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.G),
        SPACE: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
        SHIFT: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT),
      };
    }

    this.input.mouse?.disableContextMenu();

    this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      if (this.adminActive && pointer.leftButtonDown()) {
        this.adminDragStart = {
          x: pointer.x,
          y: pointer.y,
          scrollX: this.cameras.main.scrollX,
          scrollY: this.cameras.main.scrollY,
        };
        return;
      }
      if (pointer.rightButtonDown()) {
        this.clickMoveTarget = null;
        if (!this.tryOpenNearbyInteractable()) {
          this.triggerPrimaryAction();
        }
        return;
      }
      if (pointer.leftButtonDown()) {
        const playersMap = (this.room?.state as { players?: Map<string, RemotePlayerState> } | undefined)?.players;
        const me = playersMap?.get(this.room.sessionId);
        if (!me) return;
        const wx = pointer.worldX;
        const wy = pointer.worldY;
        const meW = this.toScenePos(me.zone, me.x, me.y);

        // Left-clicking directly on an NPC: talk only when standing right next to them (<= 54px); otherwise walk over!
        for (const npc of this.npcActors.values()) {
          if (npc.def.zone !== this.activeZone || !npc.sprite.visible) continue;
          const hitNpc = Math.hypot(wx - npc.sprite.x, wy - (npc.sprite.y - 20)) <= 26;
          if (hitNpc) {
            const distToNpc = Math.hypot(me.x - npc.x, me.y - npc.y);
            if (distToNpc <= 54) {
              this.clickMoveTarget = null;
              const dx = me.x - npc.x;
              const dy = me.y - npc.y;
              npc.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";
              npc.pauseMs = 3000;
              this.onTalkNpc?.(npc.def.id);
              return;
            }
            this.setClickMoveTarget(npc.sprite.x, npc.sprite.y + 16);
            return;
          }
        }

        const dist = Math.hypot(wx - meW.wx, wy - meW.wy);
        const selected = this.getSelectedItemId?.() ?? null;
        const holdingActionItem = Boolean(
          selected && (selected.startsWith("tool.") || selected.startsWith("seed.") || selected.startsWith("fertilizer.")),
        );
        // Click near character while holding tool/seed -> use tool; click farther away -> Click-to-Move!
        if (dist <= 52 && holdingActionItem) {
          this.clickMoveTarget = null;
          this.triggerPrimaryAction();
        } else {
          this.setClickMoveTarget(wx, wy);
        }
      }
    });

    this.input.on("pointermove", (pointer: Phaser.Input.Pointer) => {
      if (!this.adminActive || !this.adminDragStart || !pointer.isDown) return;
      const z = this.cameras.main.zoom || 1;
      this.cameras.main.scrollX = this.adminDragStart.scrollX - (pointer.x - this.adminDragStart.x) / z;
      this.cameras.main.scrollY = this.adminDragStart.scrollY - (pointer.y - this.adminDragStart.y) / z;
    });

    this.input.on("pointerup", () => {
      this.adminDragStart = null;
    });

    this.input.on("wheel", (_p: Phaser.Input.Pointer, _gos: unknown, _dx: number, dy: number) => {
      if (this.adminActive) {
        const next = Phaser.Math.Clamp(this.cameras.main.zoom * (dy > 0 ? 0.9 : 1.12), 0.25, 2.5);
        this.setAdminZoom(next);
        return;
      }
      if (dy !== 0) {
        this.onHotbarWheel?.(dy > 0 ? 1 : -1);
      }
    });

    if (import.meta.env.DEV) {
      this.input.keyboard?.on("keydown-F9", () => {
        this.setAdminMode(!this.adminActive);
      });
      (window as unknown as Record<string, unknown>).__HS_ADMIN__ = {
        toggle: (on?: boolean) => this.setAdminMode(on ?? !this.adminActive),
        zone: (z: string) => void this.adminInspectZone(z),
        zoom: (z: number) => this.setAdminZoom(z),
        overlay: (on: boolean) => this.setAdminOverlay(on),
        center: (x: number, y: number) => this.cameras.main.centerOn(x, y),
        report: () => this.auditCurrentZone(),
        atmosphere: (season: Season, minuteOfDay: number, weather = "sunny") =>
          this.setAtmospherePreview(season, minuteOfDay, weather),
        clearAtmosphere: () => this.clearAtmospherePreview(),
      };
    }

    this.initAtmosphereOverlays();

    this.room.onMessage(ServerMessages.ack, (ack: Ack) => {
      if (!this.scene.isActive(TownScene.KEY)) return;
      this.onAck?.(ack);
      if (ack.ok && ack.name.startsWith("farm.") && this.activeZone) {
        void this.refreshFarmTiles(this.activeZone);
      }
    });

    this.room.onMessage(ServerMessages.raidAlert, (p: { zone?: string; plot?: number; target?: string }) => {
      if (!this.scene.isActive(TownScene.KEY)) return;
      this.onCrimeEvent?.({
        kind: "raid-alert",
        zone: p?.zone ?? this.activeZone,
        plot: Number(p?.plot ?? 1),
        target: p?.target === "shippingBin" ? "shippingBin" : "crop",
      });
    });

    this.room.onMessage(ServerMessages.raidEnded, (p: { zone?: string; plot?: number }) => {
      if (!this.scene.isActive(TownScene.KEY)) return;
      this.onCrimeEvent?.({
        kind: "raid-ended",
        zone: p?.zone ?? this.activeZone,
        plot: Number(p?.plot ?? 1),
      });
    });

    this.room.onMessage(ServerMessages.castEnded, (p: { reason?: string }) => {
      if (!this.scene.isActive(TownScene.KEY)) return;
      this.onCrimeEvent?.({ kind: "cast-ended", reason: String(p?.reason ?? "") });
      if (this.activeZone) void this.refreshFarmTiles(this.activeZone);
    });

    this.room.onMessage(ServerMessages.swatted, () => {
      if (!this.scene.isActive(TownScene.KEY)) return;
      this.onCrimeEvent?.({ kind: "swatted" });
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
    for (const b of this.boatSprites.values()) {
      b.destroy();
    }
    this.boatSprites.clear();
    for (const npc of this.npcActors.values()) {
      npc.sprite.destroy();
      npc.shadow.destroy();
      npc.label.destroy();
    }
    this.npcActors.clear();
    this.actionMotion = null;
    this.npcTalkPrompt?.destroy();
    this.npcTalkPrompt = undefined;
    this.closedSignSprite?.destroy();
    this.closedSignSprite = undefined;
    this.closedSignGlow?.destroy();
    this.closedSignGlow = undefined;
    this.closedSignLabel?.destroy();
    this.closedSignLabel = undefined;
    this.closedSignMessageUntil = 0;
    for (const b of this.speechBubbles.values()) {
      b.container.destroy();
    }
    this.speechBubbles.clear();
    for (const sign of this.plotSignLabels.values()) {
      sign.destroy();
    }
    this.plotSignLabels.clear();
    for (const objs of this.lockedLandOverlays.values()) {
      for (const obj of objs) obj.destroy();
    }
    this.lockedLandOverlays.clear();
    this.landLevelsFetched = false;
    for (const img of this.wildNodeSprites.values()) {
      img.destroy();
    }
    this.wildNodeSprites.clear();
    this.wildNodesFetched = false;
    this.clearFarmVisuals();
    this.clearWeatherParticles();
    this.seasonTintRect?.destroy();
    this.seasonTintRect = undefined;
    this.ambientTintRect?.destroy();
    this.ambientTintRect = undefined;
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

      const { ox, oy } = this.chunkOffset(zone);
      const seen = new Set<string>();
      for (const t of body.tiles) {
        const key = `${t.tx},${t.ty}`;
        seen.add(key);
        this.farmTiles.set(key, t);

        const cx = ox + t.tx * 32 + 16;
        const cy = oy + t.ty * 32 + 16;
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
            const footY = oy + t.ty * 32 + 30;
            if (!vis.crop) {
              vis.crop = this.add
                .image(cx, footY, texKey, frame)
                .setOrigin(0.5, 1)
                .setDepth(worldYDepth(10, footY));
            } else {
              vis.crop.setTexture(texKey, frame).setPosition(cx, footY).setDepth(worldYDepth(10, footY));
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

  public setWorldAtmosphere(season: Season, minuteOfDay: number, weather: string) {
    this.liveWorldAtmos = { season, minuteOfDay, weather };
    if (!this.atmosPreview) {
      this.applyAtmosphere(computeAtmosphere(season, minuteOfDay, weather));
    }
  }

  public setAtmospherePreview(season: Season, minuteOfDay: number, weather = "sunny") {
    this.atmosPreview = { season, minuteOfDay, weather };
    this.applyAtmosphere(computeAtmosphere(season, minuteOfDay, weather));
  }

  public clearAtmospherePreview() {
    this.atmosPreview = null;
    const { season, minuteOfDay, weather } = this.liveWorldAtmos;
    this.applyAtmosphere(computeAtmosphere(season, minuteOfDay, weather));
  }

  private initAtmosphereOverlays() {
    const src = this.atmosPreview ?? this.liveWorldAtmos;
    this.atmosphere = computeAtmosphere(src.season, src.minuteOfDay, src.weather);
    const w = this.scale.width;
    const h = this.scale.height;
    this.seasonTintRect = this.add
      .rectangle(w / 2, h / 2, w * 2, h * 2, this.atmosphere.seasonTintColor, this.atmosphere.seasonTintAlpha)
      .setScrollFactor(0)
      .setDepth(1900);
    this.ambientTintRect = this.add
      .rectangle(w / 2, h / 2, w * 2, h * 2, this.atmosphere.ambientColor, this.atmosphere.ambientAlpha)
      .setScrollFactor(0)
      .setDepth(1901);

    this.scale.on("resize", (gameSize: Phaser.Structs.Size) => {
      this.seasonTintRect?.setPosition(gameSize.width / 2, gameSize.height / 2).setSize(gameSize.width * 2, gameSize.height * 2);
      this.ambientTintRect?.setPosition(gameSize.width / 2, gameSize.height / 2).setSize(gameSize.width * 2, gameSize.height * 2);
    });
    this.applyAtmosphere(this.atmosphere);
  }

  private applyAtmosphere(next: AtmosphereState) {
    const modeChanged = next.particleMode !== this.atmosphere.particleMode;
    this.atmosphere = next;
    this.seasonTintRect?.setFillStyle(next.seasonTintColor, next.seasonTintAlpha);
    this.ambientTintRect?.setFillStyle(next.ambientColor, next.ambientAlpha);
    const isWinter = (this.atmosPreview?.season ?? this.liveWorldAtmos.season) === "winter";
    const isLit = next.lampGlowAlpha >= 0.2;
    for (const chunk of this.mountedChunks.values()) {
      const lampVis = resolveLampVisual(chunk.zone, isWinter, isLit);
      for (const glow of chunk.lampGlows) {
        glow.sprite?.setFrame(lampVis.frame);
        glow.outer.setPosition(glow.footX + lampVis.glowDx, glow.footY + lampVis.glowDy).setAlpha(next.lampGlowAlpha * 0.24);
        glow.inner.setPosition(glow.footX + lampVis.glowDx, glow.footY + lampVis.glowDy).setAlpha(next.lampGlowAlpha * 0.48);
      }
    }
    if (modeChanged) this.clearWeatherParticles();
  }

  private clearWeatherParticles() {
    for (const p of this.weatherParticles) p.obj.destroy();
    this.weatherParticles = [];
  }

  private updateAtmosphereParticles(delta: number) {
    const mode = this.atmosphere.particleMode;
    const dt = delta / 1000;
    const w = this.scale.width;
    const h = this.scale.height;

    for (let i = this.weatherParticles.length - 1; i >= 0; i--) {
      const p = this.weatherParticles[i]!;
      p.life += delta;
      p.obj.x += p.vx * dt;
      p.obj.y += p.vy * dt;
      if (p.life >= p.maxLife || p.obj.y > h + 24 || p.obj.x < -32 || p.obj.x > w + 32) {
        p.obj.destroy();
        this.weatherParticles.splice(i, 1);
      }
    }

    if (mode === "none") return;
    const maxCount = mode === "storm" ? 64 : mode === "rain" ? 42 : mode === "snow" ? 36 : 14;
    const intervalMs = mode === "storm" ? 28 : mode === "rain" ? 45 : mode === "snow" ? 90 : 320;
    this.weatherSpawnCooldownMs -= delta;
    if (this.weatherSpawnCooldownMs > 0 || this.weatherParticles.length >= maxCount) return;
    this.weatherSpawnCooldownMs = intervalMs;

    const x = Math.random() * (w + 80) - 40;
    if (mode === "rain" || mode === "storm") {
      const streak = this.add
        .rectangle(x, -12, mode === "storm" ? 2 : 1.5, mode === "storm" ? 16 : 12, 0xcbe4ff, mode === "storm" ? 0.55 : 0.4)
        .setScrollFactor(0)
        .setDepth(1902)
        .setRotation(0.22);
      this.weatherParticles.push({
        obj: streak,
        vx: mode === "storm" ? -160 : -90,
        vy: mode === "storm" ? 640 : 480,
        life: 0,
        maxLife: 1600,
      });
    } else if (mode === "snow") {
      const flake = this.add
        .circle(x, -8, 1.5 + Math.random() * 1.5, 0xf2f8ff, 0.78)
        .setScrollFactor(0)
        .setDepth(1902);
      this.weatherParticles.push({
        obj: flake,
        vx: -18 + Math.random() * 36,
        vy: 52 + Math.random() * 36,
        life: 0,
        maxLife: 6500,
      });
    } else if (mode === "petals" || mode === "leaves") {
      const color = mode === "petals" ? (Math.random() < 0.5 ? 0xffd7e6 : 0xfff4f8) : (Math.random() < 0.5 ? 0xe8943c : 0xd4622b);
      const leaf = this.add
        .rectangle(x, -10, 4, 3, color, 0.75)
        .setScrollFactor(0)
        .setDepth(1902)
        .setRotation(Math.random() * Math.PI);
      this.weatherParticles.push({
        obj: leaf,
        vx: -24 - Math.random() * 24,
        vy: 30 + Math.random() * 24,
        life: 0,
        maxLife: 8000,
      });
    }
  }

  private tryOpenNearbyInteractable(): boolean {
    const activeTag = document.activeElement?.tagName;
    if (activeTag === "INPUT" || activeTag === "TEXTAREA") return false;
    const playersMap = (this.room?.state as { players?: Map<string, RemotePlayerState> } | undefined)?.players;
    const me = playersMap?.get(this.room.sessionId);
    if (!me || !this.activeMapData) return false;

    const layers = Array.isArray(this.activeMapData.layers) ? (this.activeMapData.layers as TiledLayer[]) : [];

    // 0) Check nearby live town NPCs (Mint / Mochi — must be visible/daytime and within 54px)
    for (const npc of this.npcActors.values()) {
      if (npc.def.zone !== this.activeZone || !npc.sprite.visible) continue;
      if (Math.hypot(me.x - npc.x, me.y - npc.y) <= 54) {
        const dx = me.x - npc.x;
        const dy = me.y - npc.y;
        npc.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";
        npc.pauseMs = 3000;
        this.onTalkNpc?.(npc.def.id);
        return true;
      }
    }

    const zonesLayer = layers.find((l) => l.name === "Zones" && l.type === "objectgroup");
    if (!zonesLayer?.objects) return false;

    const meTile = { tileX: Math.floor(me.x / 32), tileY: Math.floor(me.y / 32) };
    const front = frontTileOf(me.x, me.y, normalizeFacing(me.facing));

    for (const obj of zonesLayer.objects) {
      if (obj.visible === false) continue;
      const ox = obj.x ?? 0;
      const oy = obj.y ?? 0;
      const ow = obj.width ?? 32;
      const oh = obj.height ?? 32;

      if (obj.type === "store" && obj.name && (STORE_IDS as readonly string[]).includes(obj.name)) {
        for (const t of [front, meTile]) {
          const px = t.tileX * 32 + 16;
          const py = t.tileY * 32 + 16;
          if (px >= ox && px < ox + ow && py >= oy && py < oy + oh) {
            this.onOpenStore?.({ storeKind: obj.name as StoreId, tileX: t.tileX, tileY: t.tileY });
            return true;
          }
        }
      }

      if (this.activeZone === "town-plaza" && obj.type === "lot" && obj.name === "seed") {
        // Trigger Mint's Seed Shop when interacting anywhere within 40px of the seed shop lot
        if (me.x >= ox - 40 && me.x <= ox + ow + 40 && me.y >= oy - 24 && me.y <= oy + oh + 48) {
          if (isShopClosedSignVisible(this.atmosphere.phase)) {
            this.closedSignMessageUntil = Date.now() + 3000;
            return true;
          }
          this.onOpenShop?.();
          return true;
        }
      }
    }
    return false;
  }

  private triggerCrimeAction(kind: "steal" | "swat") {
    const activeTag = document.activeElement?.tagName;
    if (activeTag === "INPUT" || activeTag === "TEXTAREA") return;
    const playersMap = (this.room?.state as { players?: Map<string, RemotePlayerState> } | undefined)?.players;
    const me = playersMap?.get(this.room.sessionId);
    if (!me) return;
    const front = frontTileOf(me.x, me.y, normalizeFacing(me.facing));
    const reqId = ++this.reqSeq;

    if (kind === "swat") {
      try {
        this.room.send("crime.swat", { reqId, data: front });
      } catch {
        // Ignore if socket closed
      }
      return;
    }

    // Detect whether target front tile is a shippingBin store (45s) or a crop (20s)
    let targetKind: "crop" | "shippingBin" = "crop";
    if (this.activeMapData) {
      const layers = Array.isArray(this.activeMapData.layers) ? (this.activeMapData.layers as TiledLayer[]) : [];
      const zonesLayer = layers.find((l) => l.name === "Zones" && l.type === "objectgroup");
      const px = front.tileX * 32 + 16;
      const py = front.tileY * 32 + 16;
      for (const obj of zonesLayer?.objects ?? []) {
        if (obj.visible === false || obj.type !== "store" || obj.name !== "shippingBin") continue;
        const ox = obj.x ?? 0;
        const oy = obj.y ?? 0;
        const ow = obj.width ?? 32;
        const oh = obj.height ?? 32;
        if (px >= ox && px < ox + ow && py >= oy && py < oy + oh) {
          targetKind = "shippingBin";
          break;
        }
      }
    }

    this.onCrimeEvent?.({ kind: "steal-requested", targetKind, tileX: front.tileX, tileY: front.tileY });
    try {
      this.room.send("crime.steal", { reqId, data: front });
    } catch {
      // Ignore if socket closed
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
      this.triggerActionAnimation(planned.type, selectedItemId, normalizeFacing(me.facing), target.tileX, target.tileY);
    } catch {
      // Ignore if socket closed
    }
  }

  private chunkOffset(zone: string): { ox: number; oy: number } {
    if (!this.inOutdoorWorld) return { ox: 0, oy: 0 };
    return zoneOffset(this.worldLayout, zone);
  }

  private toScenePos(zone: string, x: number, y: number): { wx: number; wy: number } {
    if (!this.inOutdoorWorld) return { wx: x, wy: y };
    return toWorldCoords(this.worldLayout, zone, x, y);
  }

  private unmountChunk(zone: string) {
    const chunk = this.mountedChunks.get(zone);
    if (!chunk) return;
    for (const obj of chunk.worldObjects) obj.destroy();
    for (const layer of chunk.layers) layer.destroy();
    chunk.map.destroy();
    this.mountedChunks.delete(zone);
  }

  private clearMap() {
    this.clearAdminOverlay();
    this.clickMoveTarget = null;
    this.clickMoveMarker?.destroy();
    this.clickMoveMarker = undefined;
    for (const z of [...this.mountedChunks.keys()]) {
      this.unmountChunk(z);
    }
    this.loadingChunks.clear();
    this.currentMap = undefined;
    this.activeMapData = null;
  }

  private clearAdminOverlay() {
    for (const obj of this.adminOverlayObjects) obj.destroy();
    this.adminOverlayObjects = [];
  }

  private emitAdminState() {
    this.onAdminStateChange?.({
      active: this.adminActive,
      zone: this.activeZone,
      zoom: Number(this.cameras.main.zoom.toFixed(2)),
      showOverlay: this.adminShowOverlay,
    });
  }

  public setAdminMode(active: boolean) {
    if (!import.meta.env.DEV || !this.scene.isActive(TownScene.KEY)) return;
    this.adminActive = active;
    this.adminDragStart = null;
    if (active) {
      this.sendMove(0, 0, false);
      this.cameras.main.stopFollow();
      this.cameras.main.removeBounds();
      this.cameras.main.setZoom(0.55);
      const chunk = this.mountedChunks.get(this.activeZone);
      if (chunk) {
        this.cameras.main.centerOn(chunk.ox + chunk.map.widthInPixels / 2, chunk.oy + chunk.map.heightInPixels / 2);
      }
      this.rebuildAdminOverlay();
    } else {
      this.clearAdminOverlay();
      this.cameras.main.setZoom(2);
      const playersMap = (this.room?.state as { players?: Map<string, RemotePlayerState> } | undefined)?.players;
      const myPlayer = playersMap?.get(this.room.sessionId);
      if (myPlayer?.zone && myPlayer.zone !== this.activeZone) {
        void this.switchZone(myPlayer.zone);
      } else {
        this.applyCameraBounds();
        const myAv = this.avatars.get(this.room.sessionId);
        if (myAv) {
          this.cameras.main.startFollow(myAv.sprite, true, 0.16, 0.16);
          this.cameras.main.centerOn(myAv.sprite.x, myAv.sprite.y);
        }
      }
    }
    this.emitAdminState();
  }

  public setAdminZoom(zoom: number) {
    if (!this.adminActive) return;
    this.cameras.main.setZoom(Phaser.Math.Clamp(zoom, 0.25, 2.5));
    this.emitAdminState();
  }

  public setAdminOverlay(show: boolean) {
    this.adminShowOverlay = show;
    if (this.adminActive) {
      this.rebuildAdminOverlay();
    }
    this.emitAdminState();
  }

  public async adminInspectZone(zone: string) {
    if (!import.meta.env.DEV) return;
    if (!this.adminActive) this.setAdminMode(true);
    await this.switchZone(zone);
    const chunk = this.mountedChunks.get(zone);
    if (chunk) {
      this.cameras.main.removeBounds();
      this.cameras.main.centerOn(chunk.ox + chunk.map.widthInPixels / 2, chunk.oy + chunk.map.heightInPixels / 2);
      this.rebuildAdminOverlay();
    }
    this.emitAdminState();
  }

  private auditCurrentZone() {
    if (!this.activeMapData) return null;
    const layers = Array.isArray(this.activeMapData.layers) ? (this.activeMapData.layers as TiledLayer[]) : [];
    const props = layers.find((l) => l.name === "Props" && l.type === "objectgroup")?.objects ?? [];
    const zones = layers.find((l) => l.name === "Zones" && l.type === "objectgroup")?.objects ?? [];
    const colObjs = layers.find((l) => l.name === "Collision" && l.type === "objectgroup")?.objects ?? [];
    const unmappedProps = props.filter((o) => o.visible !== false && o.name && !PROP_SPRITES[o.name]).map((o) => ({
      name: o.name,
      x: o.x,
      y: o.y,
    }));
    return {
      zone: this.activeZone,
      sizePx: this.currentMap ? [this.currentMap.widthInPixels, this.currentMap.heightInPixels] : null,
      propCount: props.length,
      unmappedProps,
      lotCount: zones.filter((z) => z.type === "lot").length,
      collisionObjectCount: colObjs.length,
    };
  }

  private rebuildAdminOverlay() {
    this.clearAdminOverlay();
    if (!this.adminActive || !this.adminShowOverlay || !this.activeMapData) return;

    const g = this.add.graphics().setDepth(90);
    this.adminOverlayObjects.push(g);
    const { ox, oy } = this.chunkOffset(this.activeZone);
    const layers = Array.isArray(this.activeMapData.layers) ? (this.activeMapData.layers as TiledLayer[]) : [];

    // 1) Collision tile layer(s) & object layer(s): level-0 in red, level-1 (bridge) in purple
    for (const l of layers) {
      if (l.name !== "Collision" && l.name !== "Collision@1") continue;
      const isUpper = l.name === "Collision@1";
      const fillColor = isUpper ? 0xa855f7 : 0xff3b30;
      const strokeColor = isUpper ? 0xc084fc : 0xff2d55;
      if (l.type === "tilelayer") {
        const data = (l as unknown as { data?: number[]; width?: number }).data;
        const cols = (l as unknown as { width?: number }).width ?? 0;
        if (Array.isArray(data) && cols > 0) {
          g.fillStyle(fillColor, isUpper ? 0.16 : 0.28);
          for (let i = 0; i < data.length; i++) {
            if ((data[i] ?? 0) > 0) {
              const tx = i % cols;
              const ty = (i / cols) | 0;
              g.fillRect(ox + tx * 32 + 1, oy + ty * 32 + 1, 30, 30);
            }
          }
        }
      } else if (l.type === "objectgroup") {
        for (const obj of l.objects ?? []) {
          if (obj.visible === false) continue;
          g.fillStyle(fillColor, isUpper ? 0.14 : 0.25);
          g.lineStyle(2, strokeColor, 0.9);
          g.fillRect(ox + (obj.x ?? 0), oy + (obj.y ?? 0), obj.width ?? 32, obj.height ?? 32);
          g.strokeRect(ox + (obj.x ?? 0), oy + (obj.y ?? 0), obj.width ?? 32, obj.height ?? 32);
        }
      }
    }

    // 2) Zones (lot, plot, door, edge, spawn) in cyan
    const zonesLayer = layers.find((l) => l.name === "Zones" && l.type === "objectgroup");
    for (const obj of zonesLayer?.objects ?? []) {
      if (obj.visible === false) continue;
      g.lineStyle(2, 0x38d9ff, 0.9);
      g.strokeRect(ox + (obj.x ?? 0), oy + (obj.y ?? 0), obj.width ?? 32, obj.height ?? 32);
      const tag = `${obj.type ?? ""}:${obj.name ?? ""}`;
      const txt = this.add
        .text(ox + (obj.x ?? 0) + 2, oy + (obj.y ?? 0) + 2, tag, {
          fontFamily: "monospace",
          fontSize: "10px",
          color: "#ccf7ff",
          backgroundColor: "#0a2733",
        })
        .setDepth(91);
      this.adminOverlayObjects.push(txt);
    }

    // 3) Props in yellow (or bright orange if unmapped) — Tiled point props use (x, y) as exact foot anchor
    const propsLayer = layers.find((l) => l.name === "Props" && l.type === "objectgroup");
    for (const obj of propsLayer?.objects ?? []) {
      if (obj.visible === false) continue;
      const unmapped = Boolean(obj.name && !PROP_SPRITES[obj.name]);
      g.lineStyle(2, unmapped ? 0xff9500 : 0xffdf40, 0.95);
      if (obj.width && obj.height) {
        g.strokeRect(ox + (obj.x ?? 0), oy + (obj.y ?? 0), obj.width, obj.height);
      } else {
        g.strokeCircle(ox + (obj.x ?? 0), oy + (obj.y ?? 0), 6);
      }
      if (unmapped) {
        const txt = this.add
          .text(ox + (obj.x ?? 0) + 2, oy + (obj.y ?? 0) - 12, `UNMAPPED:${obj.name}`, {
            fontFamily: "monospace",
            fontSize: "10px",
            color: "#fff4d6",
            backgroundColor: "#a84400",
          })
          .setDepth(92);
        this.adminOverlayObjects.push(txt);
      }
    }
  }

  private populateGroundDecals(
    zone: string,
    map: Phaser.Tilemaps.Tilemap,
    ox: number,
    oy: number,
    out: Phaser.GameObjects.GameObject[],
  ) {
    if (zone.startsWith("interior-") || !this.textures.exists("nature-ground-decals")) return;
    const groundLayer = map.getLayer("Ground");
    if (!groundLayer) return;
    const waterLayer = map.getLayer("Water");
    const wallsLayer = map.getLayer("Walls");
    const bridgeLayer = map.getLayer("Bridge");

    const gAt = (tx: number, ty: number) => groundLayer.data[ty]?.[tx]?.index ?? 0;
    const wAt = (tx: number, ty: number) => waterLayer?.data[ty]?.[tx]?.index ?? 0;
    const isGrassIdx = (g: number) => (g >= 1 && g <= 3) || (g >= 477 && g <= 481);
    const isPathIdx = (g: number) => g >= 7 && g <= 9;
    const isGrassPathIdx = (g: number) => g >= 37 && g <= 50;
    const isSandIdx = (g: number) => g >= 10 && g <= 12;
    const isGrassSandIdx = (g: number) => g >= 51 && g <= 64;
    const isPlazaIdx = (w: number) => w >= 391 && w <= 405;
    const isWaterTile = (tx: number, ty: number) => {
      const g = gAt(tx, ty);
      const w = wAt(tx, ty);
      return (
        (w >= 286 && w <= 345) ||
        (w >= 406 && w <= 461) ||
        (g >= 15 && g <= 22) ||
        (g >= 65 && g <= 232)
      );
    };

    let seed = 0;
    for (let i = 0; i < zone.length; i++) seed = (seed * 31 + zone.charCodeAt(i)) | 0;

    for (let ty = 1; ty < map.height - 1; ty++) {
      for (let tx = 1; tx < map.width - 1; tx++) {
        // Never scatter ground decals over walls, cliffs, or bridges
        if ((wallsLayer?.data[ty]?.[tx]?.index ?? 0) > 0) continue;
        if ((bridgeLayer?.data[ty]?.[tx]?.index ?? 0) > 0) continue;

        const g = gAt(tx, ty);
        const w = wAt(tx, ty);
        if (g <= 0 || isWaterTile(tx, ty)) continue;

        // Deterministic hash per (zone, tx, ty)
        const h = Math.imul(tx * 73856093 ^ ty * 19349663 ^ seed, 2654435761) >>> 0;
        const roll = h % 100;
        const jx = ((h >>> 12) % 9) - 4;
        const jy = ((h >>> 16) % 9) - 4;
        const cx = ox + tx * 32 + 16 + jx;
        const cy = oy + ty * 32 + 16 + jy;

        const adjWater =
          isWaterTile(tx - 1, ty) ||
          isWaterTile(tx + 1, ty) ||
          isWaterTile(tx, ty - 1) ||
          isWaterTile(tx, ty + 1);
        const adjGrass =
          isGrassIdx(gAt(tx - 1, ty)) ||
          isGrassIdx(gAt(tx + 1, ty)) ||
          isGrassIdx(gAt(tx, ty - 1)) ||
          isGrassIdx(gAt(tx, ty + 1));
        const adjPathOrQuay =
          isPathIdx(gAt(tx - 1, ty)) ||
          isPathIdx(gAt(tx + 1, ty)) ||
          isPathIdx(gAt(tx, ty - 1)) ||
          isPathIdx(gAt(tx, ty + 1)) ||
          isPlazaIdx(wAt(tx - 1, ty)) ||
          isPlazaIdx(wAt(tx + 1, ty)) ||
          isPlazaIdx(wAt(tx, ty - 1)) ||
          isPlazaIdx(wAt(tx, ty + 1));

        // 1) Pure grass tiles: meadow dressing + lush riverbank softening along canals/streams
        if (isGrassIdx(g)) {
          if (adjWater) {
            if (roll < 36 && this.textures.exists("nature-tall-grass")) {
              out.push(
                this.add
                  .image(cx, cy + 4, "nature-tall-grass", (h >>> 8) % 3)
                  .setOrigin(0.5, 0.85)
                  .setDepth(1.6)
                  .setAlpha(0.9),
              );
            } else if (roll < 56) {
              const f = (h >>> 9) % 3 === 0 ? 4 : (h >>> 9) % 3 === 1 ? 1 : 0; // pebbles / clover / grass tuft
              out.push(
                this.add
                  .image(cx, cy, "nature-ground-decals", f)
                  .setDepth(1.55)
                  .setAlpha(0.88),
              );
            }
            continue;
          }
          if (roll < 9) {
            out.push(
              this.add
                .image(cx, cy, "nature-ground-decals", (h >>> 8) % 4)
                .setDepth(0.8)
                .setAlpha(0.92),
            );
          } else if (roll < 12 && this.textures.exists("nature-tall-grass")) {
            out.push(
              this.add
                .image(cx, cy + 6, "nature-tall-grass", (h >>> 10) % 3)
                .setOrigin(0.5, 0.85)
                .setDepth(0.85)
                .setAlpha(0.88),
            );
          } else if (roll === 12 && this.textures.exists("nature-twig")) {
            out.push(
              this.add
                .image(cx, cy + 2, "nature-twig", (h >>> 11) % 3)
                .setDepth(0.82)
                .setAlpha(0.85),
            );
          }
          continue;
        }

        // 2) Cobblestone / Road ↔ Grass transitions & wide plaza anti-repetition
        if (isGrassPathIdx(g) || isPathIdx(g) || isPlazaIdx(w)) {
          if (isGrassPathIdx(g) || adjGrass) {
            // Soften harsh road/plaza borders with creeping grass tufts, clover, and edge pebbles
            if (roll < 24) {
              const edgeFrame = roll < 10 ? 0 : roll < 17 ? 1 : 4;
              out.push(
                this.add
                  .image(cx, cy, "nature-ground-decals", edgeFrame)
                  .setDepth(1.55)
                  .setAlpha(0.74),
              );
            }
          } else if (roll < 11) {
            // Break tiling repetition across large plazas & cobblestone roads (stepping stones, pebbles, leaves, petals)
            const plazaFrame = roll < 4 ? 5 : roll < 7 ? 4 : roll < 9 ? 6 : 7;
            const alpha = plazaFrame === 5 ? 0.42 : plazaFrame === 4 ? 0.46 : 0.54;
            out.push(
              this.add
                .image(cx, cy, "nature-ground-decals", plazaFrame)
                .setDepth(1.5)
                .setAlpha(alpha),
            );
          }
          continue;
        }

        // 3) Beach / Sand ↔ Grass & Town-Docks transitions
        if (isGrassSandIdx(g) || isSandIdx(g)) {
          if (isGrassSandIdx(g) || adjGrass || adjPathOrQuay) {
            if (roll < 22 && this.textures.exists("nature-tall-grass")) {
              out.push(
                this.add
                  .image(cx, cy + 4, "nature-tall-grass", (h >>> 8) % 3)
                  .setOrigin(0.5, 0.85)
                  .setDepth(1.55)
                  .setAlpha(0.76),
              );
            } else if (roll < 40) {
              out.push(
                this.add
                  .image(cx, cy, "nature-ground-decals", roll < 32 ? 4 : 5)
                  .setDepth(1.5)
                  .setAlpha(0.68),
              );
            }
          } else if (roll < 6) {
            out.push(
              this.add
                .image(cx, cy, "nature-ground-decals", 4)
                .setDepth(0.8)
                .setAlpha(0.55),
            );
          }
          continue;
        }

        // 4) Pure dirt tiles (3..5 in ground.tsj -> GID 4..6): pebbles
        if (g >= 4 && g <= 6 && roll < 8) {
          out.push(
            this.add
              .image(cx, cy, "nature-ground-decals", 4)
              .setDepth(0.8)
              .setAlpha(0.88),
          );
        }
      }
    }
  }

  private populateZoneObjects(
    zone: string,
    mapData: Record<string, unknown>,
    manifest: BuildingsManifest,
    ox: number,
    oy: number,
    out: Phaser.GameObjects.GameObject[],
    fountains: Array<{ x: number; y: number; depth: number }>,
    lampGlows: StreetLampGlow[],
  ) {
    const layers = Array.isArray(mapData.layers) ? (mapData.layers as TiledLayer[]) : [];

    // 1) Exterior buildings from Zones (`type === "lot"`) via buildings.json + farm-lane player houses
    const zonesLayer = layers.find((l) => l.name === "Zones" && l.type === "objectgroup");
    for (const obj of zonesLayer?.objects ?? []) {
      if (obj.visible === false || obj.type !== "lot" || !obj.name) continue;
      const spec = resolveLotBuilding(manifest, zone, obj.name);
      if (!spec || !this.textures.exists(spec.key)) continue;
      const footX = ox + (obj.x ?? 0) + (obj.width ?? spec.frameWidth) / 2;
      const footY = oy + (obj.y ?? 0) + (obj.height ?? 96);
      const img = this.add
        .image(footX, footY, spec.key, spec.frame)
        .setOrigin(0.5, 1)
        .setDepth(worldYDepth(10, footY));
      out.push(img);
    }

    // 2) Exterior nature & town props from Props objectgroup (Tiled point objects store exact foot anchor in x, y)
    const propsLayer = layers.find((l) => l.name === "Props" && l.type === "objectgroup");
    for (const obj of propsLayer?.objects ?? []) {
      if (obj.visible === false || !obj.name) continue;
      const spec = PROP_SPRITES[obj.name];
      if (!spec || !this.textures.exists(spec.key)) continue;
      const footX = ox + (obj.x ?? 0) + (obj.width ? obj.width / 2 : 0);
      const footY = oy + (obj.y ?? 0) + (obj.height ? obj.height : 0);
      const depth = spec.flat ? 4 : worldYDepth(10, footY);
      const img = this.add
        .image(footX, footY, spec.key, spec.frame)
        .setOrigin(0.5, 1)
        .setDepth(depth);
      out.push(img);
      if (obj.name === "fountain") {
        fountains.push({ x: footX, y: footY - 68, depth: depth + 0.2 });
      }
      if (obj.name === "streetlamp") {
        const isWinter = (this.atmosPreview?.season ?? this.liveWorldAtmos.season) === "winter";
        const lampVis = resolveLampVisual(zone, isWinter, this.atmosphere.lampGlowAlpha >= 0.2);
        img.setFrame(lampVis.frame);
        const lampX = footX + lampVis.glowDx;
        const lampY = footY + lampVis.glowDy;
        const outer = this.add
          .circle(lampX, lampY, 44, 0xffc66b, this.atmosphere.lampGlowAlpha * 0.24)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(1901.4);
        const inner = this.add
          .circle(lampX, lampY, 15, 0xfff0aa, this.atmosphere.lampGlowAlpha * 0.48)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(1901.5);
        out.push(outer, inner);
        lampGlows.push({ sprite: img, footX, footY, outer, inner });
      }
    }
  }

  private applyCameraBounds() {
    if (this.adminActive) return;
    if (this.inOutdoorWorld && this.worldLayout) {
      const active = this.mountedChunks.get(this.activeZone);
      if (active) {
        let minX = active.ox;
        let maxX = active.ox + active.map.widthInPixels;
        let minY = active.oy;
        let maxY = active.oy + active.map.heightInPixels;

        // Only extend camera bounds along sides that have an actual mounted neighbor chunk
        // so the camera stays seamless across roads but NEVER pans into blank L-shaped corners!
        for (const other of this.mountedChunks.values()) {
          if (other.zone === active.zone) continue;
          const oMinX = other.ox;
          const oMaxX = other.ox + other.map.widthInPixels;
          const oMinY = other.oy;
          const oMaxY = other.oy + other.map.heightInPixels;
          const overlapY = oMinY < maxY - 32 && oMaxY > minY + 32;
          const overlapX = oMinX < maxX - 32 && oMaxX > minX + 32;
          if (overlapY && Math.abs(oMaxX - active.ox) <= 32) minX = Math.min(minX, oMinX);
          if (overlapY && Math.abs(oMinX - (active.ox + active.map.widthInPixels)) <= 32) maxX = Math.max(maxX, oMaxX);
          if (overlapX && Math.abs(oMaxY - active.oy) <= 32) minY = Math.min(minY, oMinY);
          if (overlapX && Math.abs(oMinY - (active.oy + active.map.heightInPixels)) <= 32) maxY = Math.max(maxY, oMaxY);
        }

        this.cameras.main.setBounds(minX, minY, maxX - minX, maxY - minY);
        return;
      }
      const b = this.worldLayout.bounds;
      this.cameras.main.setBounds(b.minX, b.minY, b.maxX - b.minX, b.maxY - b.minY);
    } else if (this.currentMap) {
      this.cameras.main.setBounds(0, 0, this.currentMap.widthInPixels, this.currentMap.heightInPixels);
    }
  }

  private async mountZoneChunk(zone: string, ox: number, oy: number): Promise<MountedZoneChunk | null> {
    if (this.mountedChunks.has(zone)) return this.mountedChunks.get(zone)!;
    if (this.loadingChunks.has(zone)) return null;
    this.loadingChunks.add(zone);
    try {
      const [mapData, manifest] = await Promise.all([loadHydratedMap(zone), loadBuildingsManifest()]);
      if (!this.scene.isActive(TownScene.KEY)) return null;
      if (this.mountedChunks.has(zone)) return this.mountedChunks.get(zone)!;

      const cacheKey = `tmj:${zone}`;
      if (!this.cache.tilemap.exists(cacheKey)) {
        this.cache.tilemap.add(cacheKey, {
          format: Phaser.Tilemaps.Formats.TILED_JSON,
          data: mapData,
        });
      }

      const map = this.make.tilemap({ key: cacheKey });
      const tileset = map.addTilesetImage("ground", "tiles-ground");
      const layers: Phaser.Tilemaps.TilemapLayer[] = [];
      const worldObjects: Phaser.GameObjects.GameObject[] = [];
      const animatedTiles: MountedZoneChunk["animatedTiles"] = [];
      const canalPoints: MountedZoneChunk["canalPoints"] = [];
      const fountainPoints: MountedZoneChunk["fountainPoints"] = [];
      const lampGlows: MountedZoneChunk["lampGlows"] = [];
      const isWinter = (this.atmosPreview?.season ?? this.liveWorldAtmos.season) === "winter";
      const lampVis = resolveLampVisual(zone, isWinter, this.atmosphere.lampGlowAlpha >= 0.2);

      if (tileset) {
        const animMap = cachedGroundMeta?.animations;
        for (const layerData of map.layers) {
          if (!layerData.visible) continue;
          const layer = map.createLayer(layerData.name, tileset, ox, oy);
          if (layer) {
            layer.setDepth(LAYER_DEPTHS[layerData.name] ?? 5);
            layers.push(layer);
            layer.forEachTile((tile) => {
              if (!tile || tile.index < tileset.firstgid) return;
              const localId = tile.index - tileset.firstgid;
              // Replace legacy stubby streetlamp tiles (376=lamp-top, 377=lamp-base) with #277 tall Victorian lantern
              if (localId === 376) {
                tile.setVisible(false);
                return;
              }
              if (localId === 377) {
                tile.setVisible(false);
                if (this.textures.exists("town:streetlamp")) {
                  const footX = ox + tile.x * 32 + 16;
                  const footY = oy + (tile.y + 1) * 32;
                  const depth = worldYDepth(10, footY);
                  const sprite = this.add
                    .image(footX, footY, "town:streetlamp", lampVis.frame)
                    .setOrigin(0.5, 1)
                    .setDepth(depth);
                  const lampX = footX + lampVis.glowDx;
                  const lampY = footY + lampVis.glowDy;
                  const outer = this.add
                    .circle(lampX, lampY, 44, 0xffc66b, this.atmosphere.lampGlowAlpha * 0.24)
                    .setBlendMode(Phaser.BlendModes.ADD)
                    .setDepth(1901.4);
                  const inner = this.add
                    .circle(lampX, lampY, 15, 0xfff0aa, this.atmosphere.lampGlowAlpha * 0.48)
                    .setBlendMode(Phaser.BlendModes.ADD)
                    .setDepth(1901.5);
                  worldObjects.push(sprite, outer, inner);
                  lampGlows.push({ sprite, footX, footY, outer, inner });
                }
                return;
              }
              // Hide legacy flat gray bridge tiles in town-plaza so #279 curved cozy wooden bridge shines cleanly
              if (zone === "town-plaza" && layerData.name === "Bridge" && tile.x >= 28 && tile.x <= 42 && tile.y >= 18 && tile.y <= 20) {
                tile.setVisible(false);
              }
              if (animMap && animMap.size > 0) {
                const anim = animMap.get(localId);
                if (anim) {
                  animatedTiles.push({
                    tile,
                    frames: anim.frames,
                    duration: anim.duration,
                    firstgid: tileset.firstgid,
                  });
                  if (anim.kind === "canal" && (tile.x + tile.y) % 2 === 0) {
                    canalPoints.push({ x: ox + tile.pixelX + 16, y: oy + tile.pixelY + 8 });
                  }
                }
              }
            });
          }
        }
      }

      // Mount #279 curved cozy wooden arched bridge over town-plaza's canal span (x=28..42, y=18..20)
      if (zone === "town-plaza" && this.textures.exists("town:bridge-cozy")) {
        const bridgeImg = this.add
          .image(ox + 35.5 * 32, oy + 19.6 * 32, "town:bridge-cozy")
          .setOrigin(0.5, 0.5)
          .setDepth(19.5);
        worldObjects.push(bridgeImg);
      }

      this.populateGroundDecals(zone, map, ox, oy, worldObjects);
      this.populateZoneObjects(zone, mapData, manifest, ox, oy, worldObjects, fountainPoints, lampGlows);

      if (cachedGroundMeta && !minimapUrlCache.has(zone)) {
        minimapUrlCache.set(zone, renderZoneMinimapDataUrl(mapData, cachedGroundMeta));
      }

      const chunk: MountedZoneChunk = {
        zone,
        ox,
        oy,
        map,
        mapData,
        layers,
        worldObjects,
        animatedTiles,
        canalPoints,
        fountainPoints,
        lampGlows,
      };
      this.mountedChunks.set(zone, chunk);
      this.applyCameraBounds();
      return chunk;
    } catch (err) {
      console.error(`Failed to mount chunk "${zone}":`, err);
      return null;
    } finally {
      this.loadingChunks.delete(zone);
    }
  }

  private async streamAdjacentChunks(activeZone: string, worldX: number, worldY: number) {
    if (!this.inOutdoorWorld || !this.worldLayout) return;
    const desired = selectVisibleOutdoorZones(this.worldLayout, activeZone, worldX, worldY, 1250);
    for (const z of desired) {
      if (!this.mountedChunks.has(z) && !this.loadingChunks.has(z)) {
        const { ox, oy } = zoneOffset(this.worldLayout, z);
        void this.mountZoneChunk(z, ox, oy);
      }
    }
    // Unmount far-away chunks with generous hysteresis so border walking never thrashes
    const keep = new Set(selectVisibleOutdoorZones(this.worldLayout, activeZone, worldX, worldY, 2000));
    for (const z of [...this.mountedChunks.keys()]) {
      if (!keep.has(z)) this.unmountChunk(z);
    }
  }

  private async switchZone(zone: string) {
    if (!zone || zone === this.activeZone) return;
    try {
      if (!this.worldLayout) {
        this.worldLayout = await loadWorldLayout();
      }
      if (!this.scene.isActive(TownScene.KEY)) return;

      const outdoor = isOutdoorWorldZone(this.worldLayout, zone);
      const wasReady = this.readySignaled;
      const modeChanged = outdoor !== this.inOutdoorWorld;

      if (!outdoor || modeChanged) {
        this.clearMap();
      }
      this.inOutdoorWorld = outdoor;

      const { ox, oy } = outdoor ? zoneOffset(this.worldLayout, zone) : { ox: 0, oy: 0 };
      const chunk = await this.mountZoneChunk(zone, ox, oy);
      if (!chunk || !this.scene.isActive(TownScene.KEY)) return;

      this.currentMap = chunk.map;
      this.activeMapData = chunk.mapData;
      this.activeZone = zone;
      this.clearFarmVisuals();

      if (!this.adminActive) {
        this.applyCameraBounds();
        // Only fade when entering/exiting an interior room — NEVER fade on seamless outdoor zone crossings!
        if (wasReady && (!outdoor || modeChanged)) {
          this.cameras.main.fadeIn(180, 34, 24, 16);
        }
      } else {
        this.rebuildAdminOverlay();
      }

      if (outdoor) {
        const playersMap = (this.room?.state as { players?: Map<string, RemotePlayerState> } | undefined)?.players;
        const me = playersMap?.get(this.room.sessionId);
        const pos = me ? toWorldCoords(this.worldLayout, me.zone, me.x, me.y) : { wx: ox + chunk.map.widthInPixels / 2, wy: oy + chunk.map.heightInPixels / 2 };
        void this.streamAdjacentChunks(zone, pos.wx, pos.wy);
      }

      this.onZoneChange?.(zone);
      this.emitMinimap(zone);
      void this.refreshFarmTiles(zone);
      this.maybeSignalReady();
    } catch (err) {
      console.error(`Failed to render zone "${zone}":`, err);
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

  private setClickMoveTarget(x: number, y: number) {
    this.clickMoveTarget = { x, y };
    this.clickMoveMarker?.destroy();
    const marker = this.add.circle(x, y, 7, 0xbef584, 0.25).setStrokeStyle(1.5, 0xfff099, 0.9).setDepth(6.2);
    this.clickMoveMarker = marker;
    this.tweens.add({
      targets: marker,
      scale: 1.5,
      alpha: 0,
      duration: 420,
      ease: "Quad.easeOut",
      onComplete: () => {
        if (this.clickMoveMarker === marker) this.clickMoveMarker = undefined;
        marker.destroy();
      },
    });
  }

  private pollMovementInput() {
    // Do not hijack keys if the user is typing in an input element
    const activeTag = document.activeElement?.tagName;
    if (activeTag === "INPUT" || activeTag === "TEXTAREA") {
      this.clickMoveTarget = null;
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

    if (dx !== 0 || dy !== 0) {
      this.clickMoveTarget = null;
    } else if (this.clickMoveTarget) {
      const playersMap = (this.room?.state as { players?: Map<string, RemotePlayerState> } | undefined)?.players;
      const me = playersMap?.get(this.room.sessionId);
      if (me) {
        const meW = this.toScenePos(me.zone, me.x, me.y);
        const diffX = this.clickMoveTarget.x - meW.wx;
        const diffY = this.clickMoveTarget.y - meW.wy;
        if (Math.hypot(diffX, diffY) <= 10) {
          this.clickMoveTarget = null;
        } else {
          if (Math.abs(diffX) > 6) dx = diffX > 0 ? 1 : -1;
          if (Math.abs(diffY) > 6) dy = diffY > 0 ? 1 : -1;
        }
      }
    }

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
      if (this.lastInspectedTileSig !== "") {
        this.lastInspectedTileSig = "";
        this.onFrontTileChange?.(null);
      }
      return;
    }
    const facing = normalizeFacing(me.facing);
    const front = frontTileOf(me.x, me.y, facing);
    const tile = this.farmTiles.get(`${front.tileX},${front.tileY}`) ?? null;
    const nextSig = tile
      ? `${tile.tx},${tile.ty},${tile.cropId ?? ""},${tile.watered ? 1 : 0},${Math.round(tile.progress * 100)},${tile.ready ? 1 : 0},${tile.withered ? 1 : 0},${tile.fertilizer ?? ""}`
      : "";
    if (nextSig !== this.lastInspectedTileSig) {
      this.lastInspectedTileSig = nextSig;
      this.onFrontTileChange?.(tile);
    }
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
    const { ox, oy } = this.chunkOffset(me.zone);

    for (let i = 0; i < this.targetCursors.length; i++) {
      const rect = this.targetCursors[i]!;
      const t = highlight.tiles[i];
      if (!t || highlight.mode === "none") {
        rect.setVisible(false);
      } else {
        rect
          .setPosition(ox + t.tileX * 32 + 16, oy + t.tileY * 32 + 16)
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
      const pos = this.toScenePos(state.zone, state.x, state.y);
      const shadow = this.add.ellipse(pos.wx, pos.wy - 2, 22, 9, 0x201812, 0.32).setOrigin(0.5);
      // Anchor sprite feet (bottom-center of 64×64 cell) right onto server's (x, y) foot point
      const sprite = this.add.sprite(pos.wx, pos.wy, "tiles-ground", 0).setOrigin(0.5, 0.95);
      sprite.setVisible(false);

      const label = this.add
        .text(pos.wx, pos.wy - 50, displayName, {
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

  private emitMinimap(zone = this.activeZone) {
    if (!this.onMinimapUpdate || !this.currentMap || !zone) return;
    const imageUrl = minimapUrlCache.get(zone) ?? "";
    const playersMap = (this.room?.state as { players?: Map<string, RemotePlayerState> } | undefined)?.players;
    const me = playersMap?.get(this.room.sessionId);
    this.onMinimapUpdate({
      zone,
      imageUrl,
      mapWidthPx: this.currentMap.widthInPixels,
      mapHeightPx: this.currentMap.heightInPixels,
      playerX: me && me.zone === zone ? me.x : -1,
      playerY: me && me.zone === zone ? me.y : -1,
      facing: me ? normalizeFacing(me.facing) : "down",
    });
  }

  private updateCanalFlow(delta: number) {
    this.canalFlowCooldownMs -= delta;
    if (this.canalFlowCooldownMs > 0) return;
    this.canalFlowCooldownMs = 190;

    const chunk = this.mountedChunks.get(this.activeZone);
    if (!chunk || chunk.canalPoints.length === 0) return;
    // Spawn 2–3 subtle downward-gliding foam streaks (North -> South current)
    const count = Math.min(3, chunk.canalPoints.length);
    for (let i = 0; i < count; i++) {
      const pt = chunk.canalPoints[Math.floor(Math.random() * chunk.canalPoints.length)]!;
      const ox = (Math.random() - 0.5) * 14;
      const streak = this.add.rectangle(pt.x + ox, pt.y, 2, 7, 0xd9f7ff, 0.42).setDepth(1.4);
      this.tweens.add({
        targets: streak,
        y: pt.y + 24,
        alpha: 0,
        duration: 620,
        ease: "Linear",
        onComplete: () => streak.destroy(),
      });
    }
  }

  private updateAnimatedTiles(delta: number) {
    this.tileAnimElapsed += delta;
    for (const chunk of this.mountedChunks.values()) {
      for (const entry of chunk.animatedTiles) {
        const step = Math.floor(this.tileAnimElapsed / entry.duration) % entry.frames.length;
        const nextIndex = entry.firstgid + entry.frames[step]!;
        if (entry.tile.index !== nextIndex) {
          entry.tile.index = nextIndex;
        }
      }
    }
  }

  private updateFountains(delta: number) {
    this.fountainCooldownMs -= delta;
    if (this.fountainCooldownMs > 0) return;
    this.fountainCooldownMs = 170;

    for (const chunk of this.mountedChunks.values()) {
      for (const fp of chunk.fountainPoints) {
        // Spawn basin ripples strictly in the outer water ring (never on the center stone pillar)
        const angle = Math.random() * Math.PI * 2;
        const rx = fp.x + Math.cos(angle) * (24 + Math.random() * 18);
        const ry = fp.y + 18 + Math.sin(angle) * (7 + Math.random() * 6);
        const ripple = this.add.ellipse(rx, ry, 5, 2.5, 0xffffff, 0).setStrokeStyle(1, 0xdff8ff, 0.7).setDepth(fp.depth - 0.05);
        this.tweens.add({
          targets: ripple,
          scaleX: 2.1,
          scaleY: 1.8,
          alpha: 0,
          duration: 460,
          ease: "Sine.easeOut",
          onComplete: () => ripple.destroy(),
        });
      }
    }
  }

  update(_time: number, delta: number) {
    this.updateAnimatedTiles(delta);
    this.updateCanalFlow(delta);
    this.updateFountains(delta);
    this.updateAtmosphereParticles(delta);
    this.updateTownNpcs(delta);
    this.updateClosedShopSign();

    if (!this.room?.state) return;

    if (this.adminActive) {
      const panSpeed = (480 / Math.max(0.3, this.cameras.main.zoom)) * (delta / 1000);
      if (this.cursors?.left.isDown || this.wasd?.A.isDown) this.cameras.main.scrollX -= panSpeed;
      if (this.cursors?.right.isDown || this.wasd?.D.isDown) this.cameras.main.scrollX += panSpeed;
      if (this.cursors?.up.isDown || this.wasd?.W.isDown) this.cameras.main.scrollY -= panSpeed;
      if (this.cursors?.down.isDown || this.wasd?.S.isDown) this.cameras.main.scrollY += panSpeed;
      return;
    }

    this.pollMovementInput();

    const playersMap = (this.room.state as { players?: Map<string, RemotePlayerState> }).players;
    if (!playersMap || typeof playersMap.forEach !== "function") return;

    if (this.wasd && Phaser.Input.Keyboard.JustDown(this.wasd.F)) {
      if (!this.tryOpenNearbyInteractable()) {
        this.triggerPrimaryAction();
      }
    } else if (this.wasd && Phaser.Input.Keyboard.JustDown(this.wasd.SPACE)) {
      this.triggerPrimaryAction();
    } else if (this.wasd && Phaser.Input.Keyboard.JustDown(this.wasd.R)) {
      this.triggerCrimeAction("steal");
    } else if (this.wasd && Phaser.Input.Keyboard.JustDown(this.wasd.G)) {
      this.triggerCrimeAction("swat");
    }

    const mySessionId = this.room.sessionId;
    const myPlayer = playersMap.get(mySessionId);
    if (myPlayer?.zone && myPlayer.zone !== this.activeZone) {
      void this.switchZone(myPlayer.zone);
    }
    this.updateTargetCursors(myPlayer);

    this.minimapEmitCooldownMs -= delta;
    if (this.minimapEmitCooldownMs <= 0 && myPlayer) {
      this.minimapEmitCooldownMs = 200;
      this.emitMinimap(this.activeZone);
    }

    this.chunkSyncCooldownMs -= delta;
    if (this.chunkSyncCooldownMs <= 0 && myPlayer && this.inOutdoorWorld) {
      this.chunkSyncCooldownMs = 450;
      const mw = this.toScenePos(myPlayer.zone, myPlayer.x, myPlayer.y);
      void this.streamAdjacentChunks(this.activeZone || myPlayer.zone, mw.wx, mw.wy);
    }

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
      const visible = this.inOutdoorWorld ? this.mountedChunks.has(p.zone) || p.zone === viewZone : (!viewZone || p.zone === viewZone);
      if (!visible) return;
      seen.add(sid);

      const isLocal = sid === mySessionId;
      const av = this.ensureAvatar(sid, p, isLocal);
      const pos = this.toScenePos(p.zone, p.x, p.y);

      // Snap if far (teleport / spawn), smooth-lerp during normal walking (even across seamless zone borders!)
      const distSq = (av.sprite.x - pos.wx) ** 2 + (av.sprite.y - pos.wy) ** 2;
      if (distSq > 96 * 96) {
        av.sprite.setPosition(pos.wx, pos.wy);
      } else {
        av.sprite.x += (pos.wx - av.sprite.x) * lerpAlpha;
        av.sprite.y += (pos.wy - av.sprite.y) * lerpAlpha;
      }

      const baseDepth = (p.level ?? 0) >= 1 ? 30 : 10;
      const depth = worldYDepth(baseDepth, av.sprite.y);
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

    // Remove avatars that left the room or switched to an unmounted zone
    for (const [sid, av] of this.avatars) {
      if (!seen.has(sid)) {
        av.sprite.destroy();
        av.shadow.destroy();
        av.label.destroy();
        this.avatars.delete(sid);
      }
    }

    // Sync dropped ground items, active rowboats & farm plot owner signs across mounted zones
    this.syncGroundItems(viewZone);
    this.syncBoats(viewZone);
    this.syncPlotSigns();
    if (!this.landLevelsFetched && this.mountedChunks.has("farm-lane-1")) {
      this.landLevelsFetched = true;
      void this.refreshLandLevels();
    }
    this.syncLockedLandZones();
    if (!this.wildNodesFetched && this.mountedChunks.size > 0) {
      this.wildNodesFetched = true;
      void this.refreshWildNodes();
    }
    this.syncWildNodes();
    this.updateLocalActionMotion();
    this.updateNpcTalkPrompt();
    this.updateSpeechBubbles();
  }

  private triggerActionAnimation(
    actionType: string,
    itemId: string | null,
    facing: FacingDir,
    tileX: number,
    tileY: number,
  ) {
    const duration = 230;
    this.actionMotion = { until: Date.now() + duration, duration, facing };
    const myAv = this.avatars.get(this.room?.sessionId);
    if (!myAv || !myAv.sprite.visible) return;
    const { wx, wy } = this.toScenePos(this.activeZone, tileX * 32 + 16, tileY * 32 + 16);
    const depth = myAv.sprite.depth + 0.2;
    this.spawnActionVfx(actionType, itemId, myAv.sprite.x, myAv.sprite.y - 14, facing, wx, wy, depth);
  }

  private updateLocalActionMotion() {
    const myAv = this.avatars.get(this.room?.sessionId);
    if (!myAv) return;
    const motion = this.actionMotion;
    if (!motion) {
      if (myAv.sprite.scaleX !== 1 || myAv.sprite.scaleY !== 1 || myAv.sprite.angle !== 0) {
        myAv.sprite.setScale(1, 1).setAngle(0);
      }
      return;
    }
    const now = Date.now();
    if (now >= motion.until) {
      this.actionMotion = null;
      myAv.sprite.setScale(1, 1).setAngle(0);
      return;
    }
    const t = 1 - (motion.until - now) / motion.duration;
    // Snappy anticipation → forward lunge → settle (classic 2D pixel action punch)
    const punch = Math.sin(t * Math.PI);
    const tiltDir = motion.facing === "left" ? -1 : motion.facing === "right" ? 1 : 0;
    const sx = 1 + punch * 0.1;
    const sy = 1 - punch * 0.09;
    myAv.sprite.setScale(sx, sy).setAngle(tiltDir * punch * 7);
  }

  private spawnActionVfx(
    actionType: string,
    itemId: string | null,
    fromX: number,
    fromY: number,
    facing: FacingDir,
    targetX: number,
    targetY: number,
    depth: number,
  ) {
    const id = itemId ?? "";
    const isWater = actionType === "farm.water" || id.startsWith("tool.watering");
    const isSeed = actionType === "farm.plant" || actionType === "farm.fertilize";
    const isHarvest = actionType === "farm.harvest";
    const isClear = actionType === "foraging.clear";

    // Pixel slash / swing arc in front of player for physical tool actions
    if (!isSeed && !isWater && !isHarvest) {
      const dx = facing === "left" ? -14 : facing === "right" ? 14 : 0;
      const dy = facing === "up" ? -14 : facing === "down" ? 12 : -2;
      const arcColor = isClear && id.includes("pickaxe") ? 0xdde6f2 : 0xfff3c4;
      const arc = this.add.rectangle(fromX + dx * 0.6, fromY + dy * 0.6, 14, 3, arcColor, 0.92).setDepth(depth + 0.1);
      const startAngle = facing === "left" ? 45 : facing === "right" ? -45 : -35;
      const endAngle = facing === "left" ? -55 : facing === "right" ? 55 : 40;
      arc.setAngle(startAngle);
      this.tweens.add({
        targets: arc,
        x: fromX + dx,
        y: fromY + dy,
        angle: endAngle,
        alpha: 0,
        scaleX: 1.35,
        duration: 180,
        ease: "Cubic.easeOut",
        onComplete: () => arc.destroy(),
      });
    }

    // Pixel-locked particles tailored to the action
    if (isWater) {
      const colors = [0x4fb3f6, 0x9be2ff, 0xe8fbff];
      for (let i = 0; i < 7; i++) {
        const drop = this.add
          .rectangle(fromX + (Math.random() - 0.5) * 6, fromY, 3, 3, colors[i % colors.length], 0.95)
          .setDepth(depth + 0.15);
        this.tweens.add({
          targets: drop,
          x: targetX + (Math.random() - 0.5) * 18,
          y: targetY + (Math.random() - 0.5) * 12,
          alpha: 0,
          duration: 240 + i * 24,
          ease: "Quad.easeIn",
          onComplete: () => drop.destroy(),
        });
      }
      return;
    }

    if (isSeed) {
      const colors = actionType === "farm.fertilize" ? [0x88b848, 0x5c8532, 0xc9a050] : [0xf3db7c, 0xc7a246, 0x9bd15a];
      for (let i = 0; i < 6; i++) {
        const speck = this.add
          .rectangle(fromX, fromY - 2, 3, 3, colors[i % colors.length], 1)
          .setDepth(depth + 0.15);
        this.tweens.add({
          targets: speck,
          x: targetX + (Math.random() - 0.5) * 18,
          y: targetY + (Math.random() - 0.5) * 12,
          alpha: 0,
          duration: 230 + i * 20,
          ease: "Quad.easeOut",
          onComplete: () => speck.destroy(),
        });
      }
      return;
    }

    if (isHarvest) {
      const colors = [0xffe77a, 0x8be25c, 0xffffff];
      for (let i = 0; i < 6; i++) {
        const spark = this.add
          .rectangle(targetX + (Math.random() - 0.5) * 16, targetY, 3, 3, colors[i % colors.length], 1)
          .setDepth(depth + 0.15);
        this.tweens.add({
          targets: spark,
          y: targetY - 18 - Math.random() * 10,
          alpha: 0,
          duration: 300 + i * 25,
          ease: "Quad.easeOut",
          onComplete: () => spark.destroy(),
        });
      }
      return;
    }

    // Dirt / wood / stone / leaf chips on impact
    const colors = isClear
      ? id.includes("pickaxe")
        ? [0x9ea8b4, 0xdce4ee, 0x67707c]
        : id.includes("scythe")
          ? [0x67b844, 0x9ce06c, 0x3b7a28]
          : [0xc48a4c, 0x8c5628, 0xe8ba7a]
      : [0x8f5b31, 0x623b1c, 0xba8856];
    for (let i = 0; i < 6; i++) {
      const chip = this.add
        .rectangle(targetX + (Math.random() - 0.5) * 10, targetY, 3, 3, colors[i % colors.length], 1)
        .setDepth(depth + 0.15);
      const vx = (Math.random() - 0.5) * 24;
      const vy = -12 - Math.random() * 12;
      this.tweens.add({
        targets: chip,
        x: targetX + vx,
        y: targetY + vy,
        alpha: 0,
        duration: 240 + i * 20,
        ease: "Quad.easeOut",
        onComplete: () => chip.destroy(),
      });
    }
  }

  private updateNpcTalkPrompt() {
    const playersMap = (this.room?.state as { players?: Map<string, RemotePlayerState> } | undefined)?.players;
    const me = playersMap?.get(this.room?.sessionId);
    if (!me) {
      this.npcTalkPrompt?.setVisible(false);
      return;
    }
    let nearest: { x: number; y: number; text: string } | null = null;
    let bestDist = 54;
    for (const npc of this.npcActors.values()) {
      if (npc.def.zone !== this.activeZone || !npc.sprite.visible) continue;
      const d = Math.hypot(me.x - npc.x, me.y - npc.y);
      if (d < bestDist) {
        bestDist = d;
        nearest = {
          x: npc.sprite.x,
          y: npc.sprite.y - 64,
          text: npc.def.id === "mint" ? "[F / คลิก] คุยกับมิ้นท์ · ร้านเมล็ด" : `[F / คลิก] คุยกับ${npc.def.nameTh}`,
        };
      }
    }
    if (!nearest) {
      this.npcTalkPrompt?.setVisible(false);
      return;
    }
    if (!this.npcTalkPrompt) {
      this.npcTalkPrompt = this.add
        .text(nearest.x, nearest.y, nearest.text, {
          fontFamily: '"Itim", "Noto Sans Thai", system-ui, sans-serif',
          fontSize: "10px",
          color: "#fff8d6",
          backgroundColor: "rgba(58, 35, 16, 0.88)",
          padding: { x: 6, y: 2 },
          resolution: 2,
        })
        .setOrigin(0.5, 1)
        .setDepth(900);
    } else {
      if (this.npcTalkPrompt.text !== nearest.text) this.npcTalkPrompt.setText(nearest.text);
      this.npcTalkPrompt.setPosition(nearest.x, nearest.y).setVisible(true);
    }
  }

  public async refreshWildNodes(): Promise<void> {
    try {
      const res = await fetch("/api/foraging/nodes", { credentials: "same-origin" });
      if (!res.ok) return;
      const body = (await res.json()) as { clearedIds?: string[] };
      this.clearedWildNodeIds = new Set(body.clearedIds ?? []);
      this.syncWildNodes();
    } catch {
      // Non-fatal
    }
  }

  private syncWildNodes() {
    const seen = new Set<string>();
    for (const node of WILD_NODES) {
      if (this.clearedWildNodeIds.has(node.id)) continue;
      const chunk = this.mountedChunks.get(node.zone);
      if (!chunk) continue;
      seen.add(node.id);
      if (this.wildNodeSprites.has(node.id)) continue;

      const wx = chunk.ox + node.tx * 32 + 16;
      const wy = chunk.oy + node.ty * 32 + 22;
      let img: Phaser.GameObjects.Image | null = null;
      if (node.kind === "stump" && this.textures.exists("nature-tree-stump")) {
        img = this.add.image(wx, wy, "nature-tree-stump").setOrigin(0.5, 0.78).setDepth(wy);
      } else if (node.kind === "rock" && this.textures.exists("nat:stone-small")) {
        img = this.add.image(wx, wy, "nat:stone-small", 0).setOrigin(0.5, 0.78).setDepth(wy);
      } else if (node.kind === "weeds" && this.textures.exists("nature-weeds")) {
        img = this.add.image(wx, wy, "nature-weeds", 0).setOrigin(0.5, 0.78).setDepth(wy);
      }
      if (img) this.wildNodeSprites.set(node.id, img);
    }
    for (const [id, img] of this.wildNodeSprites) {
      if (!seen.has(id)) {
        img.destroy();
        this.wildNodeSprites.delete(id);
      }
    }
  }

  public showSpeechBubble(sessionId: string, text: string): void {
    const existing = this.speechBubbles.get(sessionId);
    if (existing) {
      existing.container.destroy();
      this.speechBubbles.delete(sessionId);
    }
    const avatar = this.avatars.get(sessionId);
    if (!avatar || !avatar.sprite.visible) return;
    const clipped = text.length > 48 ? `${text.slice(0, 47)}…` : text;

    const label = this.add
      .text(0, 0, clipped, {
        fontFamily: '"Itim", "Noto Sans Thai", system-ui, sans-serif',
        fontSize: "10px",
        color: "#3a2310",
        wordWrap: { width: 136 },
        align: "center",
        resolution: 2,
      })
      .setOrigin(0.5, 1);

    const padX = 7;
    const padY = 4;
    const bw = Math.max(26, Math.ceil(label.width) + padX * 2);
    const bh = Math.max(16, Math.ceil(label.height) + padY * 2);
    const left = -Math.floor(bw / 2);
    const top = -bh - 5; // 5px room for pixel pointer tail
    label.setPosition(0, top + bh - padY);

    const bg = this.add.graphics();
    // Stepped pixel-art outline (#4a2c15) + warm parchment fill (#fff8e6) + highlight
    bg.fillStyle(0x4a2c15, 1);
    bg.fillRect(left + 1, top - 1, bw - 2, bh + 2);
    bg.fillRect(left - 1, top + 1, bw + 2, bh - 2);
    bg.fillStyle(0xfff8e6, 1);
    bg.fillRect(left, top + 1, bw, bh - 2);
    bg.fillRect(left + 1, top, bw - 2, bh);
    bg.fillStyle(0xe8d2a8, 1);
    bg.fillRect(left + 1, top + bh - 2, bw - 2, 2);
    // Downward pixel tail
    bg.fillStyle(0x4a2c15, 1);
    bg.fillRect(-4, top + bh, 8, 2);
    bg.fillRect(-3, top + bh + 2, 6, 2);
    bg.fillRect(-1, top + bh + 4, 2, 2);
    bg.fillStyle(0xfff8e6, 1);
    bg.fillRect(-3, top + bh - 1, 6, 2);
    bg.fillRect(-2, top + bh + 1, 4, 2);
    bg.fillRect(-1, top + bh + 3, 2, 1);

    // Float well above the player's name tag (name tag sits around sprite.y - 48)
    const container = this.add
      .container(avatar.sprite.x, avatar.sprite.y - 78, [bg, label])
      .setDepth(avatar.sprite.y + 80);
    this.speechBubbles.set(sessionId, { container, expiresAt: Date.now() + 5_500 });
  }

  private updateSpeechBubbles() {
    const now = Date.now();
    for (const [sid, entry] of this.speechBubbles) {
      const avatar = this.avatars.get(sid);
      if (now >= entry.expiresAt || !avatar || !avatar.sprite.visible) {
        entry.container.destroy();
        this.speechBubbles.delete(sid);
      } else {
        entry.container.setPosition(avatar.sprite.x, avatar.sprite.y - 78).setDepth(avatar.sprite.y + 80);
      }
    }
  }

  public async refreshLandLevels(): Promise<void> {
    try {
      const res = await fetch("/api/land/levels?zone=farm-lane-1", { credentials: "same-origin" });
      if (!res.ok) return;
      const body = (await res.json()) as { levels?: Record<string, number> };
      if (!body.levels) return;
      this.landLevelsByPlot.clear();
      for (const [plot, lv] of Object.entries(body.levels)) {
        this.landLevelsByPlot.set(plot, lv);
      }
      this.syncLockedLandZones();
    } catch {
      // Non-fatal
    }
  }

  private syncLockedLandZones() {
    const seen = new Set<string>();
    const hasTree = this.textures.exists("nat:tree-broadleaf");
    const hasYoungTree = this.textures.exists("nat:tree-broadleaf-young");
    const hasStump = this.textures.exists("nat:tree-stump");
    const hasLog = this.textures.exists("nat:tree-log");
    const hasBushLg = this.textures.exists("nat:bush-large");
    const hasBushSm = this.textures.exists("nat:bush-small");
    const hasStone = this.textures.exists("nat:stone-small");
    const hasFlowers = this.textures.exists("town:wildflowers");
    const hasGrass = this.textures.exists("nature-tall-grass");
    const hasWeeds = this.textures.exists("nature-weeds");

    for (const chunk of this.mountedChunks.values()) {
      const layers = Array.isArray(chunk.mapData.layers) ? (chunk.mapData.layers as TiledLayer[]) : [];
      const zonesLayer = layers.find((l) => l.name === "Zones" && l.type === "objectgroup");
      for (const obj of zonesLayer?.objects ?? []) {
        if (obj.visible === false || obj.type !== "land") continue;
        const rawProps = (obj as { properties?: unknown }).properties;
        const propList = Array.isArray(rawProps)
          ? (rawProps as Array<{ name: string; value: unknown }>)
          : [];
        const plotVal = propList.find((p) => p.name === "plot")?.value;
        const tierVal = propList.find((p) => p.name === "tier")?.value;
        if (plotVal == null || typeof tierVal !== "number") continue;
        const plotId = String(plotVal);
        const unlockedLevel = this.landLevelsByPlot.get(plotId) ?? 1;
        if (tierVal <= unlockedLevel) continue;

        const key = `${chunk.zone}:${plotId}:${tierVal}`;
        seen.add(key);
        if (this.lockedLandOverlays.has(key)) continue;

        const objs: Phaser.GameObjects.GameObject[] = [];
        const x = chunk.ox + (obj.x ?? 0);
        const y = chunk.oy + (obj.y ?? 0);
        const w = obj.width ?? 192;
        const h = obj.height ?? 288;

        // 1. Subtle overgrown tint + rustic wooden fence perimeter
        const gfx = this.add.graphics().setDepth(3.5);
        gfx.fillStyle(0x28421b, 0.11);
        gfx.fillRect(x + 2, y + 2, w - 4, h - 4);

        const drawHorizontalFence = (fy: number) => {
          // Two wooden rails
          gfx.fillStyle(0x6b4423, 1);
          gfx.fillRect(x, fy - 7, w, 3);
          gfx.fillRect(x, fy - 2, w, 3);
          gfx.fillStyle(0x9a6939, 1);
          gfx.fillRect(x, fy - 7, w, 1);
          gfx.fillRect(x, fy - 2, w, 1);
          // Fence posts every 32px
          for (let px = x; px <= x + w - 4; px += 32) {
            gfx.fillStyle(0x4a2d15, 1);
            gfx.fillRect(px, fy - 11, 6, 13);
            gfx.fillStyle(0x8a5b2e, 1);
            gfx.fillRect(px + 1, fy - 10, 4, 10);
          }
        };
        const drawVerticalFence = (fx: number) => {
          gfx.fillStyle(0x5b391d, 1);
          gfx.fillRect(fx, y, 4, h);
          gfx.fillStyle(0x8a5b2e, 1);
          gfx.fillRect(fx + 1, y, 2, h);
          for (let py = y; py <= y + h - 8; py += 32) {
            gfx.fillStyle(0x4a2d15, 1);
            gfx.fillRect(fx - 1, py, 6, 10);
            gfx.fillStyle(0x9a6939, 1);
            gfx.fillRect(fx, py + 1, 4, 7);
          }
        };

        drawHorizontalFence(y + 10);
        drawHorizontalFence(y + h - 2);
        drawVerticalFence(x + 2);
        drawVerticalFence(x + w - 6);
        objs.push(gfx);

        // 2. Organic plot-unique overgrown vegetation (avoiding grid-like repeats across the 8 farm plots)
        const plotNum = Number(plotId) || 1;
        const seedBase = plotNum * 313 + tierVal * 97;
        const rand = (n: number) => {
          const v = Math.sin(seedBase + n * 127.1 + plotNum * 19.3) * 43758.5453;
          return v - Math.floor(v);
        };

        // Scatter tall grass, weeds, wildflowers & small stones with organic sub-tile jitter
        const cols = Math.max(2, Math.floor(w / 32) - 1);
        const rows = Math.max(2, Math.floor(h / 32) - 1);
        let idx = 1;
        for (let r = 1; r < rows; r++) {
          for (let c = 1; c < cols; c++) {
            const p = rand(idx++);
            const tx = x + c * 32 + 10 + rand(idx++) * 12;
            const ty = y + r * 32 + 10 + rand(idx++) * 12;
            if (p < 0.22 && hasGrass) {
              objs.push(this.add.image(tx, ty, "nature-tall-grass", Math.floor(rand(idx++) * 3)).setDepth(4.1));
            } else if (p < 0.37 && hasWeeds) {
              objs.push(this.add.image(tx, ty, "nature-weeds", Math.floor(rand(idx++) * 3)).setDepth(4.1));
            } else if (p < 0.43 && hasFlowers) {
              objs.push(this.add.image(tx, ty, "town:wildflowers", 0).setDepth(4.1));
            } else if (p < 0.49 && hasStone) {
              objs.push(this.add.image(tx, ty, "nat:stone-small", 0).setDepth(worldYDepth(10, ty)));
            }
          }
        }

        // Place varied low bushes, stumps & fallen logs
        const bushCount = 2 + (rand(48) > 0.55 ? 1 : 0);
        for (let b = 0; b < bushCount; b++) {
          const bx = x + 28 + rand(50 + b * 5) * Math.max(24, w - 56);
          const by = y + 36 + rand(51 + b * 5) * Math.max(24, h - 72);
          const kindRoll = rand(52 + b * 5);
          if (kindRoll < 0.35 && hasBushLg) {
            objs.push(this.add.image(bx, by, "nat:bush-large", (plotNum + tierVal + b) % 2).setOrigin(0.5, 0.9).setDepth(worldYDepth(10, by)));
          } else if (kindRoll < 0.72 && hasBushSm) {
            objs.push(this.add.image(bx, by, "nat:bush-small", 0).setOrigin(0.5, 0.9).setDepth(worldYDepth(10, by)));
          } else if (kindRoll < 0.88 && hasStump) {
            objs.push(this.add.image(bx, by, "nat:tree-stump", 0).setOrigin(0.5, 0.9).setDepth(worldYDepth(10, by)));
          } else if (hasLog) {
            objs.push(this.add.image(bx, by, "nat:tree-log", 0).setOrigin(0.5, 0.9).setDepth(worldYDepth(10, by)));
          }
        }

        // Place organic multi-height trees (mixing mature + young saplings, varied count & scatter per plot)
        if (hasTree || hasYoungTree) {
          const placedTrees: Array<[number, number]> = [];
          const treeCount = w >= 224 ? (rand(77) > 0.35 ? 2 : 1) : (rand(78) > 0.25 ? 1 : 0);
          for (let t = 0; t < treeCount; t++) {
            let tx = x + 36 + rand(80 + t * 7) * Math.max(24, w - 72);
            let ty = y + 62 + rand(81 + t * 7) * Math.max(24, h - 96);
            // Push apart slightly if two trees spawn right on top of each other
            if (placedTrees.some(([px, py]) => Math.hypot(px - tx, py - ty) < 52)) {
              tx = x + 36 + rand(110 + t * 7) * Math.max(24, w - 72);
              ty = y + 62 + rand(111 + t * 7) * Math.max(24, h - 96);
            }
            placedTrees.push([tx, ty]);
            const useYoung = hasYoungTree && (rand(82 + t * 7) < 0.45 || !hasTree);
            const texKey = useYoung ? "nat:tree-broadleaf-young" : "nat:tree-broadleaf";
            const frame = Math.floor(rand(83 + t * 7) * 2);
            objs.push(
              this.add
                .image(tx, ty, texKey, frame)
                .setOrigin(0.5, 0.92)
                .setDepth(worldYDepth(10, ty)),
            );
          }
        }

        // 3. Wooden lock sign with tier & price
        const price = BALANCE.land.levels[tierVal - 1]?.price ?? 0;
        const signText = `🔒 โซน ${tierVal} · ${price.toLocaleString("en-US")} G`;
        const sign = this.add
          .text(x + w / 2, y + h - 16, signText, {
            fontFamily: '"Itim", "Noto Sans Thai", system-ui, sans-serif',
            fontSize: "11px",
            color: "#ffeec2",
            backgroundColor: "rgba(48, 28, 12, 0.82)",
            padding: { x: 6, y: 2 },
            resolution: 2,
          })
          .setOrigin(0.5, 1)
          .setDepth(worldYDepth(10, y + h) + 0.15);
        objs.push(sign);

        this.lockedLandOverlays.set(key, objs);
      }
    }

    // Destroy overlays for any zone that just got unlocked or unmounted
    for (const [key, objs] of this.lockedLandOverlays) {
      if (!seen.has(key)) {
        for (const obj of objs) obj.destroy();
        this.lockedLandOverlays.delete(key);
      }
    }
  }

  private syncPlotSigns() {
    const plotsMap = (this.room.state as { plots?: Map<string, string> }).plots;
    const seen = new Set<string>();
    for (const chunk of this.mountedChunks.values()) {
      const layers = Array.isArray(chunk.mapData.layers) ? (chunk.mapData.layers as TiledLayer[]) : [];
      const zonesLayer = layers.find((l) => l.name === "Zones" && l.type === "objectgroup");
      for (const obj of zonesLayer?.objects ?? []) {
        if (obj.visible === false || obj.type !== "plot" || !obj.name) continue;
        const plotNum = Number(obj.name);
        if (!Number.isFinite(plotNum)) continue;
        const key = `${chunk.zone}:${plotNum}`;
        seen.add(key);
        const owner = plotsMap?.get?.(key) ?? "";
        const text = formatPlotOwnerLabel(plotNum, owner);
        const wx = chunk.ox + (obj.x ?? 0) + (obj.width ?? 64) / 2;
        const wy = chunk.oy + (obj.y ?? 0) - 8;
        let label = this.plotSignLabels.get(key);
        if (!label) {
          label = this.add
            .text(wx, wy, text, {
              fontFamily: '"Itim", "Noto Sans Thai", system-ui, sans-serif',
              fontSize: "12px",
              color: owner ? "#fff5c2" : "#d9d0be",
              backgroundColor: "rgba(42, 24, 12, 0.78)",
              padding: { x: 6, y: 2 },
              resolution: 2,
            })
            .setOrigin(0.5, 1)
            .setDepth(45);
          this.plotSignLabels.set(key, label);
        } else {
          if (label.text !== text) label.setText(text);
          label.setColor(owner ? "#fff5c2" : "#d9d0be").setPosition(wx, wy);
        }
      }
    }
    for (const [key, label] of this.plotSignLabels) {
      if (!seen.has(key)) {
        label.destroy();
        this.plotSignLabels.delete(key);
      }
    }
  }

  private updateClosedShopSign() {
    const zoneVisible = this.inOutdoorWorld
      ? this.mountedChunks.has(SHOP_CLOSED_SIGN_DEF.zone)
      : this.activeZone === SHOP_CLOSED_SIGN_DEF.zone;
    const visible = isShopClosedSignVisible(this.atmosphere.phase) && zoneVisible && this.textures.exists("town:closed-sign");
    if (!visible) {
      this.closedSignSprite?.setVisible(false);
      this.closedSignGlow?.setVisible(false);
      this.closedSignLabel?.setVisible(false);
      return;
    }

    const pos = this.toScenePos(SHOP_CLOSED_SIGN_DEF.zone, SHOP_CLOSED_SIGN_DEF.x, SHOP_CLOSED_SIGN_DEF.y);
    const depth = worldYDepth(10, pos.wy);

    if (!this.closedSignGlow) {
      this.closedSignGlow = this.add.ellipse(pos.wx, pos.wy - 4, 34, 16, 0xffd98e, 0.28).setOrigin(0.5);
    }
    this.closedSignGlow.setPosition(pos.wx, pos.wy - 4).setDepth(depth - 0.1).setVisible(true);

    if (!this.closedSignSprite) {
      this.closedSignSprite = this.add
        .image(pos.wx, pos.wy, "town:closed-sign", 0)
        .setOrigin(0.5, 0.92)
        .setTint(0xfff5d8);
    }
    this.closedSignSprite.setPosition(pos.wx, pos.wy).setDepth(depth).setVisible(true);

    const playersMap = (this.room?.state as { players?: Map<string, RemotePlayerState> } | undefined)?.players;
    const me = playersMap?.get(this.room.sessionId);
    const near = Boolean(me && isNearClosedShopSign(me.zone, me.x, me.y, this.atmosphere.phase));
    const showLabel = near || Date.now() < this.closedSignMessageUntil;

    if (!this.closedSignLabel) {
      this.closedSignLabel = this.add
        .text(pos.wx, pos.wy - 34, SHOP_CLOSED_SIGN_DEF.messageTh, {
          fontFamily: '"Itim", "Noto Sans Thai", system-ui, sans-serif',
          fontSize: "11px",
          color: "#fff5c2",
          backgroundColor: "rgba(42, 24, 12, 0.85)",
          padding: { x: 6, y: 2 },
          resolution: 2,
        })
        .setOrigin(0.5, 1);
    }
    this.closedSignLabel
      .setPosition(pos.wx, pos.wy - 34)
      .setDepth(depth + 20)
      .setVisible(showLabel);
  }

  private updateTownNpcs(delta: number) {
    const dt = delta / 1000;
    const isNightCurfew = this.atmosphere.phase === "night";
    for (const def of TOWN_NPCS) {
      const visible = !isNightCurfew && (this.inOutdoorWorld ? this.mountedChunks.has(def.zone) : this.activeZone === def.zone);
      let actor = this.npcActors.get(def.id);
      if (!visible) {
        if (actor) {
          actor.sprite.setVisible(false);
          actor.shadow.setVisible(false);
          actor.label.setVisible(false);
        }
        continue;
      }

      if (!actor) {
        const pos = this.toScenePos(def.zone, def.homeX, def.homeY);
        const shadow = this.add.ellipse(pos.wx, pos.wy - 2, 22, 9, 0x201812, 0.32).setOrigin(0.5);
        const sprite = this.add.sprite(pos.wx, pos.wy, "tiles-ground", 0).setOrigin(0.5, 0.95).setVisible(false);
        const label = this.add
          .text(pos.wx, pos.wy - 48, def.nameTh, {
            fontFamily: '"Itim", "Noto Sans Thai", system-ui, sans-serif',
            fontSize: "11px",
            color: "#fff8c9",
            stroke: "#2b1b12",
            strokeThickness: 3,
            resolution: 2,
          })
          .setOrigin(0.5, 1);

        actor = {
          def,
          x: def.homeX,
          y: def.homeY,
          facing: "down",
          wpIndex: 0,
          pauseMs: 1400,
          sprite,
          shadow,
          label,
          textureKey: "",
          baking: true,
          lastAnim: "",
        };
        this.npcActors.set(def.id, actor);

        const targetActor = actor;
        void ensureCharacterTexture(this, def.appearance)
          .then((texKey) => {
            if (!this.scene.isActive(TownScene.KEY) || this.npcActors.get(def.id) !== targetActor) return;
            targetActor.textureKey = texKey;
            targetActor.baking = false;
            targetActor.sprite.setTexture(texKey, 0).setVisible(true);
          })
          .catch(() => {
            targetActor.baking = false;
          });
      }

      let moving = false;
      if (def.waypoints.length > 1 && def.walkSpeedPxPerSec > 0) {
        if (actor.pauseMs > 0) {
          actor.pauseMs -= delta;
        } else {
          const wp = def.waypoints[actor.wpIndex]!;
          const dx = wp.x - actor.x;
          const dy = wp.y - actor.y;
          const dist = Math.hypot(dx, dy);
          if (dist <= 3) {
            actor.x = wp.x;
            actor.y = wp.y;
            actor.wpIndex = (actor.wpIndex + 1) % def.waypoints.length;
            actor.pauseMs = 2200;
            actor.facing = "down";
          } else {
            const stepDist = Math.min(dist, def.walkSpeedPxPerSec * dt);
            actor.x += (dx / dist) * stepDist;
            actor.y += (dy / dist) * stepDist;
            actor.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";
            moving = true;
          }
        }
      }

      const pos = this.toScenePos(def.zone, actor.x, actor.y);
      const depth = worldYDepth(10, pos.wy);
      actor.shadow.setVisible(true).setPosition(pos.wx, pos.wy - 2).setDepth(depth - 0.1);
      actor.label.setVisible(true).setPosition(pos.wx, pos.wy - 48).setDepth(depth + 0.25);
      if (actor.textureKey) {
        actor.sprite.setVisible(true).setPosition(pos.wx, pos.wy).setDepth(depth);
        const key = animKey(actor.textureKey, moving, actor.facing);
        if (actor.lastAnim !== key && this.anims.exists(key)) {
          actor.sprite.play(key, true);
          actor.lastAnim = key;
        }
      }
    }
  }

  private syncBoats(viewZone: string) {
    const boatsMap = (
      this.room.state as {
        boats?: Map<string, { zone: string; x: number; y: number; level?: number; facing?: string }>;
      }
    ).boats;
    const seen = new Set<string>();
    if (boatsMap && typeof boatsMap.forEach === "function" && this.textures.exists("prop-rowboat")) {
      boatsMap.forEach((boat, id) => {
        const visible = this.inOutdoorWorld ? this.mountedChunks.has(boat.zone) : !viewZone || boat.zone === viewZone;
        if (!visible) return;
        seen.add(id);
        const pos = this.toScenePos(boat.zone, boat.x, boat.y);
        const depth = worldYDepth((boat.level ?? 0) >= 1 ? 30 : 10, pos.wy) - 0.05;
        const texture = this.textures.get("prop-rowboat");
        const requestedFrame = rowboatFrameForFacing(boat.facing ?? "down");
        const frame = requestedFrame < texture.frameTotal - 1 ? requestedFrame : 0;
        let sprite = this.boatSprites.get(id);
        if (!sprite) {
          sprite = this.add.image(pos.wx, pos.wy, "prop-rowboat", frame).setOrigin(0.5, 0.82);
          this.boatSprites.set(id, sprite);
        }
        sprite.setFrame(frame).setPosition(pos.wx, pos.wy).setDepth(depth);
      });
    }
    for (const [id, sprite] of this.boatSprites) {
      if (!seen.has(id)) {
        sprite.destroy();
        this.boatSprites.delete(id);
      }
    }
  }

  private syncGroundItems(viewZone: string) {
    const groundMap = (this.room.state as { ground?: Map<string, RemoteGroundItemState> }).ground;
    const seenGround = new Set<string>();

    if (groundMap && typeof groundMap.forEach === "function") {
      groundMap.forEach((g, id) => {
        const visible = this.inOutdoorWorld ? this.mountedChunks.has(g.zone) : (!viewZone || g.zone === viewZone);
        if (!visible) return;
        seenGround.add(id);
        const { ox, oy } = this.chunkOffset(g.zone);
        const gx = ox + g.tx * 32 + 16;
        const gy = oy + g.ty * 32 + 20;
        const depth = worldYDepth((g.level ?? 0) >= 1 ? 30 : 10, gy) - 0.02;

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
