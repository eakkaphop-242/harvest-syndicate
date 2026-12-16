/**
 * อ่านแมป Tiled (.tmj JSON) — ใช้ร่วม server (ตัดสินชน) และ client (ทำนายการเดิน)
 * กติกาแมป: public/game/README.md · เลเยอร์ `Collision` (tile layer: ช่องที่มี tile = ทึบ, หรือ object layer: สี่เหลี่ยม = ทึบ)
 * เลเยอร์ `Zones` (object layer): `type = spawn` (name = ชื่อจุด), `type = door` (properties targetMap, targetSpawn),
 * `type = plot` (name = เลขแปลง — สี่เหลี่ยมครอบช่องดินที่พรวนได้ของแปลงนั้น)
 *
 * `type = store` (name = silo|barn|fridge|shippingBin) = ที่เก็บของ · property `plot` = ของเจ้าของแปลงนั้น · ไม่ใส่ = ของส่วนตัวของคนที่เปิด
 *
 * ชั้นสูง-ต่ำ (มติผังเมือง 2026-12-14): `Collision` = ชั้น 0 · `Collision@1` = ชั้น 1 (ลานบน/บนสะพาน) · `Zones` `type = level`
 * (property `level` 0|1) = เท้าแตะแล้วย้ายไปชั้นนั้น วางเป็นคู่หัว-ท้ายบันได · spawn/plot/door ใส่ property `level` ได้ (door ไม่ใส่ = ทุกชั้น)
 *
 * ชิ้นแมปถอดเข้าออก (มติผังเมืองข้อ 2 · ตัวประกอบอยู่ที่ `town.ts`): `type = edge` = ช่องต่อชิดขอบแมป · `type = lot` = ที่วางอาคาร
 */
import { STORE_IDS, type StoreId } from "./inventory.js";

export type Level = 0 | 1;
export interface TiledProperty { name: string; type?: string; value: unknown }
export interface TiledObject { id: number; name?: string; type?: string; class?: string; x: number; y: number; width?: number; height?: number; properties?: TiledProperty[] }
export interface TiledLayer { name: string; type: "tilelayer" | "objectgroup" | "group" | "imagelayer"; data?: number[]; width?: number; height?: number; objects?: TiledObject[]; layers?: TiledLayer[] }
export interface TiledMap { width: number; height: number; tilewidth: number; tileheight: number; infinite?: boolean; layers: TiledLayer[]; properties?: TiledProperty[] }

export interface Rect { x: number; y: number; w: number; h: number }
export interface Door extends Rect { targetMap: string; targetSpawn: string; /** ไม่ใส่ = เข้าได้จากทุกชั้น */ level?: Level }
export interface LevelZone extends Rect { level: Level }
export type Side = "N" | "E" | "S" | "W";
/** ช่องต่อกับชิ้นแมปข้าง ๆ — `to` ใส่ตอนประกอบตามไฟล์ .world (ไม่มี = ยังไม่มีชิ้นมาต่อ ทางปิด) */
export interface Edge extends Rect { name: string; side: Side; level: Level; to?: { map: string; dx: number; dy: number } }
export interface Lot extends Rect { name: string; level: Level }
/** ที่เก็บของ (#202) — การชนวาดแยกใน `Collision` */
export interface Store extends Rect { kind: StoreId; plot?: string; level: Level }
export interface BoatDock extends Rect { name: string; level: Level }
export interface FishingZone extends Rect { name: string; kind: "nearshore" | "offshore" | "reef"; level: Level }
/** โซนขยายที่ดิน B6 (type = "land", properties: plot, tier 1..6) */
export interface LandZone extends Rect { name: string; plot: string; tier: number; level: Level }
/** ประตูในห้องที่ออกไปหน้าอาคาร — ปลายทางตามล็อตที่อาคารตั้งอยู่ตอนนั้น (ย้ายอาคารแล้วไม่ต้องแก้แมปห้อง) */
export const OUTSIDE = "@outside";

export interface GameMap {
  id: string;
  /** ขนาดเป็นพิกเซล */
  widthPx: number;
  heightPx: number;
  tile: number;
  cols: number;
  rows: number;
  /** 1 = ทึบ (index = row * cols + col) */
  solid: Uint8Array;
  /** สี่เหลี่ยมทึบจาก object layer */
  solidRects: Rect[];
  /** ช่องน้ำพายเรือได้ (`Water`/`Boatable` layers และ water tile GIDs จาก tileset) */
  water: Uint8Array;
  /** การชนของชั้น 1 (`Collision@1`) — null = แมปชั้นเดียว */
  upper: { solid: Uint8Array; solidRects: Rect[] } | null;
  levelZones: LevelZone[];
  edges: Edge[];
  lots: Map<string, Lot>;
  /** อาคารที่วางบนล็อตตอนนี้ (ล็อต → การชน + ประตู) — เปลี่ยนได้ตอนเกมเดินอยู่ ผ่าน `placeBuilding` */
  built: Map<string, { building: string; level: Level; solidRects: Rect[]; door?: Door }>;
  /** ห้องข้างใน: จุดหน้าอาคารที่ประตู `@outside` พาออกไป */
  outside: { map: string; x: number; y: number; level: Level } | null;
  spawns: Map<string, { x: number; y: number; level?: Level }>;
  doors: Door[];
  /** แปลงฟาร์ม: ชื่อ → สี่เหลี่ยม (พิกเซล) */
  plots: Map<string, Rect & { level?: Level }>;
  /** โซนขยายที่ดิน B6 ของแต่ละแปลง (tier 1..6) */
  lands: LandZone[];
  stores: Store[];
  boatDocks: BoatDock[];
  fishingZones: FishingZone[];
  properties: Record<string, unknown>;
}

const props = (p?: TiledProperty[]) => Object.fromEntries((p ?? []).map((x) => [x.name, x.value]));
const kindOf = (o: TiledObject) => o.type || o.class || "";

function flatten(layers: TiledLayer[]): TiledLayer[] {
  return layers.flatMap((l) => (l.type === "group" ? flatten(l.layers ?? []) : [l]));
}

export function parseTiledMap(id: string, json: unknown, opts: { boatableGids?: ReadonlySet<number> } = {}): GameMap {
  const m = json as TiledMap;
  if (!m || !Array.isArray(m.layers) || !(m.width > 0) || !(m.height > 0)) throw new Error(`map ${id}: ไม่ใช่ไฟล์ Tiled .tmj`);
  if (m.infinite) throw new Error(`map ${id}: ไม่รองรับแมป infinite`);
  if (m.tilewidth !== m.tileheight) throw new Error(`map ${id}: tile ต้องเป็นสี่เหลี่ยมจัตุรัส`);
  const tile = m.tilewidth;
  const layers = flatten(m.layers);
  const readCollision = (name: string) => {
    const solid = new Uint8Array(m.width * m.height);
    const solidRects: Rect[] = [];
    for (const l of layers.filter((x) => x.name === name)) {
      if (l.type === "tilelayer") {
        if (!Array.isArray(l.data)) throw new Error(`map ${id}: ${name} ต้องเก็บแบบ CSV/array (ไม่บีบอัด)`);
        l.data.forEach((gid, i) => { if (gid !== 0) solid[i] = 1; });
      } else if (l.type === "objectgroup") {
        for (const o of l.objects ?? []) if ((o.width ?? 0) > 0 && (o.height ?? 0) > 0) solidRects.push({ x: o.x, y: o.y, w: o.width!, h: o.height! });
      }
    }
    return { solid, solidRects };
  };
  const { solid, solidRects } = readCollision("Collision");
  const badLayer = layers.find((l) => /^Collision@/.test(l.name) && l.name !== "Collision@1");
  if (badLayer) throw new Error(`map ${id}: ไม่รู้จักเลเยอร์ "${badLayer.name}" (มีแค่ Collision และ Collision@1)`);
  const upper = layers.some((l) => l.name === "Collision@1") ? readCollision("Collision@1") : null;
  const water = new Uint8Array(m.width * m.height);
  for (const l of layers.filter((x) => x.type === "tilelayer" && (x.name === "Water" || x.name === "Boatable"))) {
    if (!Array.isArray(l.data)) throw new Error(`map ${id}: ${l.name} ต้องเก็บแบบ CSV/array`);
    l.data.forEach((gid, i) => { if (gid !== 0) water[i] = 1; });
  }
  if (opts.boatableGids?.size) {
    for (const l of layers.filter((x) => x.type === "tilelayer" && x.name === "Ground")) {
      if (!Array.isArray(l.data)) throw new Error(`map ${id}: Ground ต้องเก็บแบบ CSV/array`);
      l.data.forEach((gid, i) => {
        if (opts.boatableGids!.has((gid >>> 0) & 0x1fffffff)) water[i] = 1;
      });
    }
  }
  /** property `level` ของ object — ผิดค่า หรือใช้ชั้น 1 โดยไม่มี Collision@1 = error ตอนโหลด */
  const levelOf = (o: TiledObject, v: unknown): Level | undefined => {
    if (v === undefined) return undefined;
    if (v !== 0 && v !== 1) throw new Error(`map ${id}: object #${o.id} level ต้องเป็น 0 หรือ 1`);
    if (v === 1 && !upper) throw new Error(`map ${id}: object #${o.id} ใช้ level 1 แต่ไม่มีเลเยอร์ Collision@1`);
    return v;
  };
  const levelZones: LevelZone[] = [];
  const edges: Edge[] = [];
  const lots: GameMap["lots"] = new Map();
  const spawns: GameMap["spawns"] = new Map();
  const doors: Door[] = [];
  const plots: GameMap["plots"] = new Map();
  const lands: LandZone[] = [];
  const stores: Store[] = [];
  const boatDocks: BoatDock[] = [];
  const fishingZones: FishingZone[] = [];
  for (const l of layers.filter((x) => x.name === "Zones" && x.type === "objectgroup")) {
    for (const o of l.objects ?? []) {
      const p = props(o.properties);
      const level = levelOf(o, p.level);
      const lv = level === undefined ? {} : { level };
      if (kindOf(o) === "level") {
        if (level === undefined || !((o.width ?? 0) > 0 && (o.height ?? 0) > 0)) throw new Error(`map ${id}: level #${o.id} ต้องมี property level และขนาด`);
        levelZones.push({ x: o.x, y: o.y, w: o.width!, h: o.height!, level });
      }
      if (kindOf(o) === "edge") {
        const r = { x: o.x, y: o.y, w: o.width ?? 0, h: o.height ?? 0 };
        const W = m.width * tile, H = m.height * tile;
        const sides = ([["N", r.y === 0], ["S", r.y + r.h === H], ["W", r.x === 0], ["E", r.x + r.w === W]] as [Side, boolean][]).filter(([, on]) => on).map(([s]) => s);
        if (!o.name || sides.length !== 1) throw new Error(`map ${id}: edge #${o.id} ต้องมีชื่อ และชิดขอบแมปด้านเดียว (ห้ามอยู่มุม)`);
        const along = sides[0] === "N" || sides[0] === "S" ? r.w : r.h;
        if (along !== EDGE_TILES * tile || r.x % tile || r.y % tile) throw new Error(`map ${id}: edge "${o.name}" ต้องยาว ${EDGE_TILES} ช่องพอดี และตรง grid`);
        if (edges.some((e) => e.name === o.name)) throw new Error(`map ${id}: ชื่อ edge "${o.name}" ซ้ำ`);
        edges.push({ ...r, name: o.name, side: sides[0]!, level: level ?? 0 });
      }
      if (kindOf(o) === "lot") {
        const r = { x: o.x, y: o.y, w: o.width ?? 0, h: o.height ?? 0 };
        if (!o.name || !(r.w > 0 && r.h > 0) || [r.x, r.y, r.w, r.h].some((v) => v % tile)) throw new Error(`map ${id}: lot #${o.id} ต้องมีชื่อ ขนาด และตรง grid`);
        if (lots.has(o.name)) throw new Error(`map ${id}: ชื่อ lot "${o.name}" ซ้ำ`);
        lots.set(o.name, { ...r, name: o.name, level: level ?? 0 });
      }
      if (kindOf(o) === "spawn" && o.name) spawns.set(o.name, { x: o.x, y: o.y, ...lv });
      if (kindOf(o) === "door") {
        if (typeof p.targetMap !== "string" || typeof p.targetSpawn !== "string") throw new Error(`map ${id}: door #${o.id} ต้องมี targetMap/targetSpawn`);
        doors.push({ x: o.x, y: o.y, w: o.width ?? tile, h: o.height ?? tile, targetMap: p.targetMap, targetSpawn: p.targetSpawn, ...lv });
      }
      if (kindOf(o) === "plot") {
        if (!o.name || !((o.width ?? 0) > 0 && (o.height ?? 0) > 0)) throw new Error(`map ${id}: plot #${o.id} ต้องมีชื่อและขนาด`);
        if (plots.has(o.name)) throw new Error(`map ${id}: ชื่อแปลง "${o.name}" ซ้ำ`);
        plots.set(o.name, { x: o.x, y: o.y, w: o.width!, h: o.height!, ...lv });
      }
      if (kindOf(o) === "land") {
        if ((o.width ?? 0) > 0 && (o.height ?? 0) > 0 && p.plot !== undefined && typeof p.tier === "number") {
          lands.push({
            name: o.name || `${String(p.plot)}-${p.tier}`,
            plot: String(p.plot),
            tier: p.tier,
            x: o.x,
            y: o.y,
            w: o.width!,
            h: o.height!,
            level: level ?? 0,
          });
        }
      }
      if (kindOf(o) === "store") {
        const kind = STORE_IDS.find((k) => k === o.name);
        if (!kind || !((o.width ?? 0) > 0 && (o.height ?? 0) > 0)) throw new Error(`map ${id}: store #${o.id} ชื่อต้องเป็น ${STORE_IDS.join("/")} และมีขนาด`);
        stores.push({ kind, x: o.x, y: o.y, w: o.width!, h: o.height!, level: level ?? 0, ...(p.plot === undefined ? {} : { plot: String(p.plot) }) });
      }
      if (kindOf(o) === "boatDock") {
        if (!o.name || !((o.width ?? 0) > 0 && (o.height ?? 0) > 0)) throw new Error(`map ${id}: boatDock #${o.id} ต้องมีชื่อและขนาด`);
        boatDocks.push({ name: o.name, x: o.x, y: o.y, w: o.width!, h: o.height!, level: level ?? 0 });
      }
      if (kindOf(o) === "fishingZone") {
        if (!o.name || !((o.width ?? 0) > 0 && (o.height ?? 0) > 0)) throw new Error(`map ${id}: fishingZone #${o.id} ต้องมีชื่อและขนาด`);
        if (p.kind !== "nearshore" && p.kind !== "offshore" && p.kind !== "reef") throw new Error(`map ${id}: fishingZone #${o.id} kind ต้องเป็น nearshore/offshore/reef`);
        fishingZones.push({ name: o.name, kind: p.kind, x: o.x, y: o.y, w: o.width!, h: o.height!, level: level ?? 0 });
      }
    }
  }
  for (const s of stores) if (s.plot != null && !plots.has(s.plot)) throw new Error(`map ${id}: store ${s.kind} ผูกกับแปลง "${s.plot}" ที่ไม่มี`);
  return { id, widthPx: m.width * tile, heightPx: m.height * tile, tile, cols: m.width, rows: m.height, solid, solidRects, water, upper, levelZones, edges, lots, built: new Map(), outside: null, spawns, doors, plots, lands, stores, boatDocks, fishingZones, properties: props(m.properties) };
}

/** ช่องต่อระหว่างชิ้นแมปยาวเท่ากันทุกจุด ชิ้นไหนก็ต่อกันได้ */
export const EDGE_TILES = 4;

const overlap = (a: Rect, b: Rect) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

const collisionOf = (map: GameMap, level: Level) => (level === 1 && map.upper ? map.upper : map);

/** กล่องชนนี้ทับของทึบ (ของชั้นที่อยู่)/ขอบแมปไหม */
export function blocked(map: GameMap, box: Rect, level: Level = 0): boolean {
  const { solid, solidRects } = collisionOf(map, level);
  if (box.x < 0 || box.y < 0 || box.x + box.w > map.widthPx || box.y + box.h > map.heightPx) return true;
  const c0 = Math.floor(box.x / map.tile), c1 = Math.floor((box.x + box.w - 1e-6) / map.tile);
  const r0 = Math.floor(box.y / map.tile), r1 = Math.floor((box.y + box.h - 1e-6) / map.tile);
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (solid[r * map.cols + c]) return true;
  return solidRects.some((s) => overlap(box, s)) || hitsBuilding(map, box, level);
}
function hitsBuilding(map: GameMap, box: Rect, level: Level): boolean {
  for (const b of map.built.values()) if (b.level === level && b.solidRects.some((s) => overlap(box, s))) return true;
  return false;
}

/** เรืออนุญาตเฉพาะเลเยอร์น้ำเท่านั้น: กล่องเรือต้องอยู่ในช่องน้ำหมด */
export function boatBlocked(map: GameMap, box: Rect, level: Level = 0): boolean {
  if (level !== 0 || box.x < 0 || box.y < 0 || box.x + box.w > map.widthPx || box.y + box.h > map.heightPx) return true;
  const c0 = Math.floor(box.x / map.tile), c1 = Math.floor((box.x + box.w - 1e-6) / map.tile);
  const r0 = Math.floor(box.y / map.tile), r1 = Math.floor((box.y + box.h - 1e-6) / map.tile);
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    if (!inMap(map, { tx: c, ty: r }) || map.water[r * map.cols + c] !== 1) return true;
  }
  return false;
}

export function doorAt(map: GameMap, box: Rect, level: Level = 0): Door | undefined {
  const hit = (d: Door) => (d.level === undefined || d.level === level) && overlap(box, d);
  for (const b of map.built.values()) if (b.door && hit(b.door)) return b.door;
  return map.doors.find(hit);
}

// ---------- ช่อง (tile) ----------

export interface TileXY { tx: number; ty: number }
export type Facing = "up" | "down" | "left" | "right";
const FACING: Record<Facing, TileXY> = { up: { tx: 0, ty: -1 }, down: { tx: 0, ty: 1 }, left: { tx: -1, ty: 0 }, right: { tx: 1, ty: 0 } };

/** ช่องที่ยืนอยู่ — x,y คือกึ่งกลางเท้า (ขอบล่าง) จึงถอยขึ้นนิดเดียวก่อนปัด */
export const standingTile = (map: GameMap, b: Body): TileXY => ({ tx: Math.floor(b.x / map.tile), ty: Math.floor((b.y - 1e-3) / map.tile) });
/** ช่องตรงหน้าตามทิศที่หัน ห่าง `dist` ช่อง (Action ใช้ BALANCE.actions.rangeTiles) */
export function frontTile(map: GameMap, b: Body, facing: Facing, dist = 1): TileXY {
  const s = standingTile(map, b), d = FACING[facing];
  return { tx: s.tx + d.tx * dist, ty: s.ty + d.ty * dist };
}
export const inMap = (map: GameMap, t: TileXY) => t.tx >= 0 && t.ty >= 0 && t.tx < map.cols && t.ty < map.rows;
/** ช่องนี้ทึบไหม (Collision แบบ tile หรือ object ที่ทับช่อง) */
export const tileSolid = (map: GameMap, t: TileXY, level: Level = 0) => {
  const { solid, solidRects } = collisionOf(map, level);
  return !inMap(map, t) || solid[t.ty * map.cols + t.tx] === 1 || solidRects.some((s) => overlap(tileRect(map, t), s)) || hitsBuilding(map, tileRect(map, t), level);
};
export const tileRect = (map: GameMap, t: TileXY): Rect => ({ x: t.tx * map.tile, y: t.ty * map.tile, w: map.tile, h: map.tile });
/**
 * เอื้อมถึงกันข้ามชั้นไหม (ระยะเช็กแยก) — ชั้นเดียวกัน หรือฝ่ายใดยืนบนหัว/ท้ายบันได (โซน `level`)
 * ข้อหลังกันโจรยืนคร่อมเส้นเปลี่ยนชั้นแล้วหวดไม่โดน · ทุกระบบที่ใช้ระยะใกล้ต้องผ่านตัวนี้
 */
export function levelsReach(map: GameMap, a: { level?: number; tile: TileXY }, b: { level?: number; tile: TileXY }): boolean {
  const onStairs = (t: TileXY) => map.levelZones.some((z) => overlap(tileRect(map, t), z));
  return (a.level ?? 0) === (b.level ?? 0) || onStairs(a.tile) || onStairs(b.tile);
}

/** แปลงที่ช่องนี้อยู่ (นับจากกึ่งกลางช่อง · ต้องอยู่ชั้นเดียวกัน) — null = ไม่ใช่ที่ดินฟาร์ม */
export function plotAt(map: GameMap, t: TileXY, level: number = 0): string | null {
  const cx = (t.tx + 0.5) * map.tile, cy = (t.ty + 0.5) * map.tile;
  for (const [name, r] of map.plots) if ((r.level ?? 0) === level && cx >= r.x && cx < r.x + r.w && cy >= r.y && cy < r.y + r.h) return name;
  return null;
}

/** โซนขยายที่ดิน B6 ที่ช่องนี้อยู่ (tier 1..6) — null = อยู่นอกเขตที่ดิน */
export function landAt(map: GameMap, t: TileXY, level: number = 0): LandZone | null {
  const cx = (t.tx + 0.5) * map.tile, cy = (t.ty + 0.5) * map.tile;
  for (const lz of map.lands) {
    if (lz.level === level && cx >= lz.x && cx < lz.x + lz.w && cy >= lz.y && cy < lz.y + lz.h) return lz;
  }
  return null;
}

/** ที่เก็บของที่ช่องนี้ (นับจากกึ่งกลางช่อง) */
export function storeAt(map: GameMap, t: TileXY): Store | undefined {
  const cx = (t.tx + 0.5) * map.tile, cy = (t.ty + 0.5) * map.tile;
  return map.stores.find((r) => cx >= r.x && cx < r.x + r.w && cy >= r.y && cy < r.y + r.h);
}

/** ทิศที่ client ส่ง (เจตนา) */
export interface MoveIntent { dx: -1 | 0 | 1; dy: -1 | 0 | 1; sprint?: boolean }
export interface Body { x: number; y: number; /** ไม่ใส่ = ชั้น 0 */ level?: Level }
export interface MoveParams { speedTilesPerSec: number; /** กล่องชนรอบเท้า (พิกเซล) — x,y ของ body = กึ่งกลางเท้า */ hitbox: { w: number; h: number } }

export const boxOf = (b: Body, p: MoveParams): Rect => ({ x: b.x - p.hitbox.w / 2, y: b.y - p.hitbox.h, w: p.hitbox.w, h: p.hitbox.h });

/**
 * ขยับ 1 tick แบบแยกแกน (ชนแล้วไถลตามกำแพงได้) · เดินทแยงความเร็วเท่าเดินตรง
 * ถ้าระยะต่อ tick ยาวกว่าครึ่ง tile แบ่งเป็นช่วงย่อย กันทะลุกำแพงบาง (และกันข้ามโซนเปลี่ยนชั้น)
 */
export function step(map: GameMap, b: Body, intent: MoveIntent, dtMs: number, p: MoveParams): Body {
  if (!intent.dx && !intent.dy) return b;
  const len = Math.hypot(intent.dx, intent.dy);
  const dist = (p.speedTilesPerSec * map.tile * dtMs) / 1000;
  const parts = Math.max(1, Math.ceil(dist / (map.tile / 2)));
  let { x, y } = b;
  let level: Level = b.level ?? 0;
  for (let i = 0; i < parts; i++) {
    const vx = (intent.dx / len) * (dist / parts), vy = (intent.dy / len) * (dist / parts);
    x = slide(map, x, vx, (nx) => boxOf({ x: nx, y }, p), level);
    y = slide(map, y, vy, (ny) => boxOf({ x, y: ny }, p), level);
    level = levelAfter(map, { x, y, level }, p);
  }
  return { x, y, level };
}

/** กลางเท้าแตะโซน `level` → ย้ายชั้น (ถ้ายืนในชั้นใหม่ได้ ไม่งั้นอยู่ชั้นเดิม กันติดในกำแพง) */
function levelAfter(map: GameMap, b: Body, p: MoveParams): Level {
  const now: Level = b.level ?? 0, fy = b.y - p.hitbox.h / 2;
  const z = map.levelZones.find((r) => b.x >= r.x && b.x < r.x + r.w && fy >= r.y && fy < r.y + r.h);
  return z && z.level !== now && !blocked(map, boxOf(b, p), z.level) ? z.level : now;
}

/**
 * เดินชนขอบแมปตรงช่องต่อที่มีชิ้นมาต่อ → ตำแหน่งในชิ้นถัดไป (null = ไม่ได้ข้าม)
 * ต้องกำลังเดินออกทางนั้นจริง → เพิ่งข้ามมาแล้วยืนเฉย/เดินเลียบขอบ ไม่เด้งกลับ
 */
export function crossEdge(map: GameMap, b: Body, i: MoveIntent, p: MoveParams): { map: string; x: number; y: number; level: Level } | null {
  const box = boxOf(b, p), near = 0.5;
  for (const e of map.edges) {
    if (!e.to || e.level !== (b.level ?? 0)) continue;
    const alongX = e.side === "N" || e.side === "S";
    const [from, to] = alongX ? [box.x, box.x + box.w] : [box.y, box.y + box.h];
    // ช่องต่อที่เรียงติดกันไปชิ้นเดียวกัน = ทางกว้างทางเดียว (คร่อมรอยต่อได้ ไม่สะดุด)
    const covers = (v: number) => map.edges.some((o) => o.side === e.side && o.level === e.level && o.to?.map === e.to!.map && (alongX ? v >= o.x && v <= o.x + o.w : v >= o.y && v <= o.y + o.h));
    if (!covers(from) || !covers(to)) continue;
    const out = e.side === "N" ? i.dy < 0 && box.y <= near : e.side === "S" ? i.dy > 0 && box.y + box.h >= map.heightPx - near
      : e.side === "W" ? i.dx < 0 && box.x <= near : i.dx > 0 && box.x + box.w >= map.widthPx - near;
    if (!out) continue;
    // ขอบของชิ้นนี้ในพิกัดชิ้นถัดไป แล้วถอยเข้าไปให้กล่องชนอยู่ข้างในพอดี
    const { dx, dy } = e.to;
    return {
      map: e.to.map, level: e.level,
      x: e.side === "E" ? map.widthPx + dx + p.hitbox.w / 2 : e.side === "W" ? dx - p.hitbox.w / 2 : b.x + dx,
      y: e.side === "S" ? map.heightPx + dy + p.hitbox.h : e.side === "N" ? dy : b.y + dy,
    };
  }
  return null;
}

/** ขยับแกนเดียว: ไปได้เต็มก็ไปเต็ม ไม่งั้นค้นหาระยะไกลสุดที่ไม่ชน (ชิดกำแพงพอดี ไม่ค้างห่าง) */
function slide(map: GameMap, from: number, v: number, box: (n: number) => Rect, level: Level): number {
  if (!v) return from;
  if (!blocked(map, box(from + v), level)) return from + v;
  let lo = 0, hi = 1;
  for (let k = 0; k < 12; k++) {
    const mid = (lo + hi) / 2;
    if (blocked(map, box(from + v * mid), level)) hi = mid; else lo = mid;
  }
  return from + v * lo;
}
