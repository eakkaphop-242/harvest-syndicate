import Phaser from "phaser";
import type { TownState } from "../../shared/state.js";
import { boatFrameIndex, tileLayerMatrix } from "./town-scene-data.js";

const MAPS = [
  "beach",
  "farm-lane-1",
  "dev-bridge",
  "dev-house",
  "dev-room",
  "dev-sandbox",
  "dev-town-civic",
  "dev-town-plaza",
  "interior-blacksmith-t1",
  "interior-carpenter-t1",
  "interior-home-mint-t1",
  "interior-livestock-shop-t1",
  "interior-pet-fashion-shop-t1",
  "interior-police-station-t1",
  "interior-seedshop-t1",
  "interior-town-hall-t1",
  "mountain",
  "town-civic",
  "town-docks",
  "town-plaza",
] as const;
const TILE_SIZE = 32;
const RENDERED_TILE_LAYERS = new Set(["Ground", "Water", "Walls", "Bridge", "Above"]);

interface TiledTileLayer {
  name: string;
  type: "tilelayer" | string;
  data?: number[];
  width?: number;
  height?: number;
  x?: number;
  y?: number;
  visible?: boolean;
}

interface TiledMapData {
  width: number;
  height: number;
  tilewidth: number;
  tileheight: number;
  layers: TiledTileLayer[];
}

export interface TownSceneData {
  state: TownState;
  sessionId: string;
}

export class TownScene extends Phaser.Scene {
  private state!: TownState;
  private sessionId = "";
  private mapId = "";
  private mapLayers: Phaser.Tilemaps.TilemapLayer[] = [];
  private boats = new Map<string, Phaser.GameObjects.Image>();
  private cameraTarget!: Phaser.GameObjects.Zone;

  constructor() {
    super({ key: "TownScene" });
  }

  preload() {
    for (const mapId of MAPS) this.load.json(`map:${mapId}`, `/game/maps/${mapId}.tmj`);
    this.load.spritesheet("town-ground", "/game/tiles/ground.png", { frameWidth: TILE_SIZE, frameHeight: TILE_SIZE });
    this.load.spritesheet("town-rowboat", "/game/sprites/nature/rowboat.png", { frameWidth: 64, frameHeight: 128 });
  }

  create(data: TownSceneData) {
    this.state = data.state;
    this.sessionId = data.sessionId;
    this.cameraTarget = this.add.zone(0, 0, 1, 1);
    this.cameras.main.startFollow(this.cameraTarget, false, 1, 1);
    this.scale.on("resize", this.resizeCamera, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off("resize", this.resizeCamera, this);
      this.clearMap();
    });
    this.syncWorld();
  }

  update() {
    this.syncWorld();
  }

  private syncWorld() {
    const player = this.state.players.get(this.sessionId);
    if (!player) return;
    if (player.zone !== this.mapId) this.buildMap(player.zone);
    this.cameraTarget.setPosition(player.x, player.y);
    const visibleBoats = new Set<string>();
    for (const [id, boat] of this.state.boats.entries()) {
      if (boat.zone !== this.mapId) continue;
      visibleBoats.add(id);
      let sprite = this.boats.get(id);
      if (!sprite) {
        sprite = this.add.image(boat.x, boat.y, "town-rowboat", boatFrameIndex(boat.facing)).setOrigin(0.5, 0.82);
        this.boats.set(id, sprite);
      }
      sprite.setFrame(boatFrameIndex(boat.facing)).setPosition(boat.x, boat.y).setDepth(10_000 + boat.y);
    }
    for (const [id, sprite] of this.boats) {
      if (!visibleBoats.has(id)) {
        sprite.destroy();
        this.boats.delete(id);
      }
    }
  }

  private buildMap(mapId: string) {
    this.clearMap();
    this.mapId = mapId;
    const map = this.cache.json.get(`map:${mapId}`) as TiledMapData | undefined;
    if (!map) throw new Error(`No client map asset loaded for zone "${mapId}"`);
    if (map.tilewidth !== TILE_SIZE || map.tileheight !== TILE_SIZE) {
      throw new Error(`Map "${mapId}" uses an unsupported tile size`);
    }
    const tilemap = this.make.tilemap({
      tileWidth: map.tilewidth,
      tileHeight: map.tileheight,
      width: map.width,
      height: map.height,
    });
    const tileset = tilemap.addTilesetImage("ground", "town-ground", TILE_SIZE, TILE_SIZE, 0, 0, 1);
    if (!tileset) throw new Error(`Could not load ground tileset for zone "${mapId}"`);
    const layers = map.layers.filter((layer) =>
      layer.type === "tilelayer" && layer.visible !== false && RENDERED_TILE_LAYERS.has(layer.name),
    );
    for (const [depth, layer] of layers.entries()) {
      if (!layer.data || !layer.width || !layer.height) throw new Error(`Map "${mapId}" has invalid tile layer "${layer.name}"`);
      const rendered = tilemap.createBlankLayer(
        layer.name,
        tileset,
        (layer.x ?? 0) * TILE_SIZE,
        (layer.y ?? 0) * TILE_SIZE,
        map.width,
        map.height,
        TILE_SIZE,
        TILE_SIZE,
      );
      if (!rendered) throw new Error(`Could not create tile layer "${layer.name}" for zone "${mapId}"`);
      tilemap.putTilesAt(tileLayerMatrix(layer.data, layer.width, layer.height), 0, 0, false, rendered);
      rendered.setDepth(depth);
      this.mapLayers.push(rendered);
    }
    this.cameras.main.setBounds(0, 0, map.width * TILE_SIZE, map.height * TILE_SIZE);
    this.cameras.main.centerOn(this.cameraTarget.x, this.cameraTarget.y);
  }

  private clearMap() {
    for (const layer of this.mapLayers) layer.destroy();
    this.mapLayers = [];
    for (const sprite of this.boats.values()) sprite.destroy();
    this.boats.clear();
  }

  private resizeCamera() {
    const camera = this.cameras.main;
    camera.centerOn(this.cameraTarget.x, this.cameraTarget.y);
  }
}
