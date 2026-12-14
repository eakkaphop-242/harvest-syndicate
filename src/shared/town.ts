import { tileSolid, type Edge, type GameMap, type Rect, type Side } from "./tilemap.js";

/**
 * ประกอบเมืองจากชิ้นแมป + อาคารบนล็อต (มติผังเมืองข้อ 2 · 2026-12-14)
 * - ชิ้นแมปต่อกันตามตำแหน่งในไฟล์ `.world` ของ Tiled — เพิ่ม/ถอด/สลับชิ้น = แก้ไฟล์ .world ไม่แตะชิ้นอื่น
 * - อาคารไม่อยู่ในแมป: แมปมีแค่ล็อต อาคารไหนอยู่ล็อตไหนมาจาก `buildings.json`
 * ฟังก์ชันล้วน ใช้ร่วม server/client
 */

// ---------- ชิ้นแมป ----------
export interface WorldFile { type?: string; maps?: { fileName: string; x: number; y: number }[] }
const OPPOSITE: Record<Side, Side> = { N: "S", S: "N", E: "W", W: "E" };

/** แถวช่องชิดขอบที่ช่องต่อนี้ครอบ — ต้องเดินได้ทุกช่อง ไม่งั้นข้ามมาแล้วติดกำแพง */
function edgeTiles(map: GameMap, e: Edge) {
  const n = (v: number) => v / map.tile;
  const out = [];
  if (e.side === "N" || e.side === "S") for (let i = 0; i < n(e.w); i++) out.push({ tx: n(e.x) + i, ty: e.side === "N" ? 0 : map.rows - 1 });
  else for (let i = 0; i < n(e.h); i++) out.push({ tx: e.side === "W" ? 0 : map.cols - 1, ty: n(e.y) + i });
  return out;
}

/** เชื่อมช่องต่อของชิ้นที่ติดกันใน .world (แก้ `edge.to`) · ชิ้นที่ `maps` ไม่มี ถือว่าถอดออก → ทางฝั่งนั้นปิด */
export function connectWorld(name: string, world: WorldFile, maps: Map<string, GameMap>): void {
  const err = (m: string): never => { throw new Error(`${name}: ${m}`); };
  const placed = (world.maps ?? []).flatMap((w) => {
    const map = maps.get(w.fileName.replace(/^.*\//, "").replace(/\.tmj$/, ""));
    return map ? [{ map, x: w.x, y: w.y }] : [];
  });
  for (const [i, a] of placed.entries())
    for (const b of placed.slice(i + 1)) {
      if (a.map.id === b.map.id) err(`ชิ้น "${a.map.id}" อยู่ซ้ำ 2 ที่`);
      if (a.x < b.x + b.map.widthPx && b.x < a.x + a.map.widthPx && a.y < b.y + b.map.heightPx && b.y < a.y + a.map.heightPx) err(`ชิ้น "${a.map.id}" กับ "${b.map.id}" ซ้อนทับกัน`);
    }
  for (const a of placed)
    for (const e of a.map.edges) {
      delete e.to;
      const w: Rect = { x: a.x + e.x, y: a.y + e.y, w: e.w, h: e.h };
      const horiz = e.side === "E" || e.side === "W";
      // ชิ้นที่ชิดขอบด้านนี้และคร่อมช่วงของช่องต่อ
      const n = placed.find((b) => b !== a && (
        e.side === "E" ? b.x === a.x + a.map.widthPx : e.side === "W" ? b.x + b.map.widthPx === a.x
        : e.side === "S" ? b.y === a.y + a.map.heightPx : b.y + b.map.heightPx === a.y)
        && (horiz ? b.y < w.y + w.h && w.y < b.y + b.map.heightPx : b.x < w.x + w.w && w.x < b.x + b.map.widthPx));
      if (!n) continue; // ยังไม่มีชิ้นมาต่อ
      const t = n.map.edges.find((o) => o.side === OPPOSITE[e.side] && (horiz ? n.y + o.y === w.y : n.x + o.x === w.x));
      if (!t) return err(`ช่องต่อ "${a.map.id}/${e.name}" ชนกับ "${n.map.id}" แต่ฝั่งนั้นไม่มีช่องต่อตรงกัน`);
      if (t.level !== e.level) err(`ช่องต่อ "${a.map.id}/${e.name}" กับ "${n.map.id}/${t.name}" อยู่คนละชั้น`);
      const wall = edgeTiles(a.map, e).find((x) => tileSolid(a.map, x, e.level));
      if (wall) err(`ช่องต่อ "${a.map.id}/${e.name}" มีของทึบขวางที่ช่อง (${wall.tx},${wall.ty})`);
      e.to = { map: n.map.id, dx: a.x - n.x, dy: a.y - n.y };
    }
}

// ---------- อาคาร ----------
export interface BuildingKind {
  /** ชื่อไฟล์ภาพ (`art/sets.json` / `public/game/sprites/buildings/<slug>.png`) */
  sprite: string;
  /** ฐานอาคาร [กว้าง, ลึก] ช่อง รวมของหน้าร้านที่ติดกับตัวอาคาร (`docs/core/14` ขนาดอาคารเมือง) */
  size: [number, number];
  /** ช่องประตู (นับจากซ้ายของอาคาร) · ไม่ใส่ = กลางอาคาร */
  doorTx?: number;
  /** แมปห้องข้างใน · ไม่ใส่ = ไม่มีประตู (แผง/เต็นท์) */
  room?: string;
}
export interface BuildingsFile {
  buildings?: Record<string, BuildingKind>;
  /** แมป → ล็อต → อาคาร (null/ไม่ใส่ = ที่ว่าง) */
  lots?: Record<string, Record<string, string | null>>;
}

/** ลึกของช่องประตูที่เว้าเข้าไปในฐานอาคาร (ช่อง) — ต้องเดินเข้าไปเอง เดินเลียบหน้าตึกไม่หลุดเข้า */
const DOORWAY = 0.5;

/**
 * วางอาคารบนล็อต (แทนของเดิม) หรือ `null` = รื้อเป็นที่ว่าง · อาคารชิดล่าง กลางล็อต
 * เรียกซ้ำตอนเกมเดินอยู่ได้ (Town Era) — คนที่อยู่ในที่นั้นให้ `movement.setLot` ย้ายออก
 */
export function placeBuilding(maps: Map<string, GameMap>, kinds: Record<string, BuildingKind>, mapId: string, lotName: string, building: string | null): void {
  const at = `ล็อต "${mapId}/${lotName}"`;
  const map = maps.get(mapId), lot = map?.lots.get(lotName);
  if (!map || !lot) throw new Error(`${at} ไม่มีในแมป`);
  // ตรวจให้ครบก่อนแก้อะไร — ข้อมูลผิดต้องไม่ทำให้อาคารเดิมหาย
  const next = building === null ? null : plan(maps, kinds, map, lotName, building, at);
  map.built.delete(lotName);
  if (!next) return; // ไม่ล้าง `outside` ของห้อง — คนที่ยังอยู่ข้างในออกมาหน้าล็อตได้เหมือนเดิม
  map.built.set(lotName, next.built);
  if (next.room) next.room.outside = { map: map.id, ...lotFront(map, lotName) };
}

function plan(maps: Map<string, GameMap>, kinds: Record<string, BuildingKind>, map: GameMap, lotName: string, building: string, at: string) {
  const lot = map.lots.get(lotName)!, T = map.tile;
  const k = Object.hasOwn(kinds, building) ? kinds[building]! : undefined;
  if (!k) throw new Error(`${at}: ไม่รู้จักอาคาร "${building}"`);
  const [w, h] = k.size;
  if (w * T > lot.w || h * T > lot.h) throw new Error(`${at}: ${building} (${w}×${h}) ใหญ่กว่าล็อต (${lot.w / T}×${lot.h / T})`);
  const x = lot.x + Math.floor((lot.w / T - w) / 2) * T, y = lot.y + lot.h - h * T, bottom = lot.y + lot.h;
  const base = { building, level: lot.level };
  if (!k.room) return { built: { ...base, solidRects: [{ x, y, w: w * T, h: h * T }] }, room: null };

  const doorTx = k.doorTx ?? Math.floor(w / 2);
  if (!Number.isInteger(doorTx) || doorTx < 0 || doorTx >= w) throw new Error(`${at}: ${building} doorTx อยู่นอกอาคาร`);
  const room = maps.get(k.room);
  if (!room) throw new Error(`${at}: ไม่มีแมปห้อง "${k.room}"`);
  if (!room.spawns.has("entry")) throw new Error(`แมปห้อง "${k.room}" ต้องมีจุด spawn ชื่อ entry`);
  for (const m of maps.values())
    for (const [name, b] of m.built)
      if (b.door?.targetMap === room.id && !(m === map && name === lotName)) throw new Error(`${at}: ห้อง "${room.id}" ใช้กับล็อต "${m.id}/${name}" อยู่แล้ว (1 อาคารต่อ 1 ห้อง)`);
  const dx = x + doorTx * T, dy = bottom - DOORWAY * T;
  if (tileSolid(map, { tx: dx / T, ty: bottom / T }, lot.level)) throw new Error(`${at}: หน้าประตู ${building} มีของขวาง`);
  const solidRects: Rect[] = [
    { x, y, w: w * T, h: h * T - DOORWAY * T }, // ตัวอาคารเหนือช่องประตู
    { x, y: dy, w: dx - x, h: DOORWAY * T },
    { x: dx + T, y: dy, w: x + w * T - dx - T, h: DOORWAY * T },
  ].filter((r) => r.w > 0 && r.h > 0);
  // ประตูอยู่ครึ่งในของช่องเว้า
  const door = { x: dx, y: dy, w: T, h: (DOORWAY * T) / 4, targetMap: room.id, targetSpawn: "entry", level: lot.level };
  return { built: { ...base, solidRects, door }, room };
}

/** จุดยืนหน้าล็อต (กลางหน้าประตูถ้ามีอาคาร) — ใช้ตอนออกจากห้อง และย้ายคนออกตอนสร้าง/รื้อ */
export function lotFront(map: GameMap, lotName: string) {
  const lot = map.lots.get(lotName)!, door = map.built.get(lotName)?.door;
  return { x: door ? door.x + door.w / 2 : lot.x + lot.w / 2, y: lot.y + lot.h + map.tile * 0.75, level: lot.level };
}

/** วางอาคารทุกหลังตามไฟล์ · แมปที่ไม่ได้โหลด = ข้าม (ชิ้นที่ถอดออก) */
export function placeAll(maps: Map<string, GameMap>, file: BuildingsFile): void {
  for (const [mapId, lots] of Object.entries(file.lots ?? {}))
    if (maps.has(mapId)) for (const [lot, b] of Object.entries(lots)) placeBuilding(maps, file.buildings ?? {}, mapId, lot, b);
}
