/**
 * ตรวจห้องภายใน (#141) — ล้วน (ไม่แตะ process.exit/console) ให้ `scripts/try-interior.ts` (CLI) และเทสเรียกใช้ร่วมกัน
 * โหลด .tmj จริงผ่าน `loadMaps`, จำลองเดินจาก `entry` ไปทุกจุด interact แล้วออกประตู, ตรวจ 9 ข้อตามหัวข้อ E ของ issue
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { loadMaps } from "../../src/server/modules/movement/maps.js";
import { createMovement } from "../../src/server/modules/movement/service.js";
import { blocked, boxOf, inMap, OUTSIDE, tileSolid, type GameMap, type TileXY } from "../../src/shared/tilemap.js";
import { readImage, writePng } from "./image-io.js";
import type { Rgba } from "./pixelize.js";

export const MAPS_DIR = path.resolve("public/game/maps");
export const FURNITURE_DIR = path.resolve("public/game/sprites/furniture");
const PARAMS = { speedTilesPerSec: 6, hitbox: { w: 20, h: 12 } };

/** ขนาดตามมติ (ตาราง A/D ของ #141) — ห้องใหม่ที่ยังไม่เพิ่มในนี้ข้ามเฉพาะเช็กขนาด ไม่ข้ามเช็กอื่น */
export const ROOM_SIZE: Record<string, [number, number]> = {
  "interior-seedshop-t1": [12, 8],
  "interior-home-mint-t1": [10, 7],
  "interior-blacksmith-t1": [10, 8],
  "interior-carpenter-t1": [12, 8],
  "interior-livestock-shop-t1": [12, 8],
  "interior-pet-fashion-shop-t1": [10, 8],
  "interior-town-hall-t1": [16, 10],
  "interior-police-station-t1": [14, 9],
  "interior-home-may-t1": [8, 6],
  "interior-home-june-fah-t1": [10, 7],
  "interior-home-bank-toey-t1": [10, 7],
  "interior-home-leo-t1": [8, 6],
  "interior-home-ice-t1": [8, 6],
};

export type Status = "ok" | "fail" | "warn";
export interface Check { status: Status; label: string }
const ok = (label: string): Check => ({ status: "ok", label });
const bad = (label: string): Check => ({ status: "fail", label });
const warn = (label: string): Check => ({ status: "warn", label });
export const ICON: Record<Status, string> = { ok: "✅", fail: "❌", warn: "⚠️" };

// ---------- อ่านข้อมูลดิบที่ GameMap ไม่เก็บ (Props, interact — ยังไม่มีใน tilemap.ts ตามเจตนาของ #141) ----------
interface RawObj { name?: string; type?: string; class?: string; x: number; y: number; width?: number; height?: number; properties?: { name: string; value: unknown }[] }
interface RawLayer { name: string; type: string; objects?: RawObj[]; layers?: RawLayer[] }
const flatten = (layers: RawLayer[]): RawLayer[] => layers.flatMap((l) => (l.type === "group" ? flatten(l.layers ?? []) : [l]));
const kindOf = (o: RawObj) => o.type || o.class || "";
const propsOf = (o: RawObj) => Object.fromEntries((o.properties ?? []).map((p) => [p.name, p.value]));
const roomJson = (roomId: string) => JSON.parse(readFileSync(path.join(MAPS_DIR, `${roomId}.tmj`), "utf8")) as { layers: RawLayer[] };

export interface RawProp { name: string; x: number; y: number; placeholder: boolean; issue?: number }
export interface RawInteract { name: string; x: number; y: number; w: number; h: number; npc?: string }
export interface ZoneKind { kind: string; name?: string; x: number; y: number; w: number; h: number }
export interface RawRoom { props: RawProp[]; interacts: RawInteract[]; zoneKinds: ZoneKind[] }

export function readRaw(roomId: string): RawRoom {
  const layers = flatten(roomJson(roomId).layers ?? []);
  const props: RawProp[] = [];
  const interacts: RawInteract[] = [];
  const zoneKinds: ZoneKind[] = [];
  for (const l of layers) {
    if (l.name === "Props" && l.type === "objectgroup")
      for (const o of l.objects ?? [])
        if (kindOf(o) === "prop" && o.name) {
          const p = propsOf(o);
          props.push({ name: o.name, x: o.x, y: o.y, placeholder: !!p.placeholder, issue: p.issue === undefined ? undefined : Number(p.issue) });
        }
    if (l.name === "Zones" && l.type === "objectgroup")
      for (const o of l.objects ?? []) {
        zoneKinds.push({ kind: kindOf(o), name: o.name, x: o.x, y: o.y, w: o.width ?? 0, h: o.height ?? 0 });
        if (kindOf(o) === "interact" && o.name) {
          const p = propsOf(o);
          interacts.push({ name: o.name, x: o.x, y: o.y, w: o.width ?? 32, h: o.height ?? 32, npc: typeof p.npc === "string" ? p.npc : undefined });
        }
      }
  }
  return { props, interacts, zoneKinds };
}

// ---------- buildings.json: ห้องนี้ผูกกับอาคาร/ล็อตไหนแล้วหรือยัง ----------
interface BuildingsFile { buildings?: Record<string, { room?: string }>; lots?: Record<string, Record<string, string | null>> }
export function findBuilding(roomId: string): { key: string; hasLot: boolean } | null {
  const file = JSON.parse(readFileSync(path.join(MAPS_DIR, "buildings.json"), "utf8")) as BuildingsFile;
  const entry = Object.entries(file.buildings ?? {}).find(([, b]) => b.room === roomId);
  if (!entry) return null;
  const [key] = entry;
  const hasLot = Object.values(file.lots ?? {}).some((lots) => Object.values(lots).includes(key));
  return { key, hasLot };
}

// ---------- flood fill: ช่องเดินได้ทุกช่องถึงจาก entry ไหม ----------
function reachable(map: GameMap, from: TileXY): Set<number> {
  const seen = new Set<number>([from.ty * map.cols + from.tx]);
  const stack: TileXY[] = [from];
  while (stack.length) {
    const t = stack.pop()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const n = { tx: t.tx + dx, ty: t.ty + dy };
      if (!inMap(map, n) || tileSolid(map, n)) continue;
      const key = n.ty * map.cols + n.tx;
      if (!seen.has(key)) { seen.add(key); stack.push(n); }
    }
  }
  return seen;
}

// ---------- เดินจำลอง ----------
type Mover = { zone: string; x: number; y: number; facing: "up" | "down" | "left" | "right"; moving: boolean; away: boolean; level?: 0 | 1 };
/** เดินไปจุด (x,y) ทีละ tick จน "ถึง" (ใกล้พอ) หรือออกจากห้องไปแล้ว หรือหมดเวลา — คืน true ถ้าถึง/ออกไปแล้ว */
function walkTo(m: ReturnType<typeof createMovement>, p: Mover, startZone: string, x: number, y: number, maxTicks = 400): boolean {
  for (let i = 0; i < maxTicks; i++) {
    if (p.zone !== startZone) return true;
    const dx = x - p.x, dy = y - p.y;
    if (Math.hypot(dx, dy) < 4) { m.stop("a"); return true; }
    m.setIntent("a", { dx: dx > 1 ? 1 : dx < -1 ? -1 : 0, dy: dy > 1 ? 1 : dy < -1 ? -1 : 0 });
    m.tick([["a", p]], 50);
  }
  m.stop("a");
  return false;
}

export interface RoomResult { roomId: string; checks: Check[]; path: TileXY[] }

export function testRoom(maps: Map<string, GameMap>, roomId: string, raw: RawRoom): RoomResult {
  const checks: Check[] = [];
  const map = maps.get(roomId);
  if (!map) { checks.push(bad(`ไม่พบห้อง ${roomId} ใน loadMaps()`)); return { roomId, checks, path: [] }; }

  // 1. ขนาดตามมติ + grid 32
  checks.push(map.tile === 32 ? ok("tile 32×32") : bad(`tile ต้องเป็น 32×32 (ได้ ${map.tile})`));
  const want = ROOM_SIZE[roomId];
  if (!want) checks.push(warn(`ไม่มีขนาดอ้างอิงใน ROOM_SIZE สำหรับ "${roomId}" — เพิ่มแถวในตารางนี้เมื่อห้องนี้เคาะขนาดแล้ว`));
  else checks.push(map.cols === want[0] && map.rows === want[1] ? ok(`ขนาด ${map.cols}×${map.rows} ตรงมติ`) : bad(`ขนาด ${map.cols}×${map.rows} ไม่ตรงมติ (ต้อง ${want[0]}×${want[1]})`));

  // 2. โครงตามกติกา B
  const spawnNames = [...map.spawns.keys()];
  checks.push(spawnNames.length === 1 && spawnNames[0] === "entry" ? ok('มี spawn "entry" จุดเดียว') : bad(`ต้องมี spawn ชื่อ "entry" พอดี 1 จุด (เจอ ${spawnNames.join(",") || "ไม่มี"})`));
  const door0 = map.doors[0];
  checks.push(map.doors.length === 1 && door0?.targetMap === OUTSIDE && door0?.targetSpawn === "-" ? ok('door ชี้ออก @outside/"-" จุดเดียว') : bad(`ต้องมี door 1 จุด targetMap="@outside" targetSpawn="-" (เจอ ${map.doors.length} จุด)`));
  const badKinds = [...new Set(raw.zoneKinds.filter((z) => ["edge", "lot", "level"].includes(z.kind)).map((z) => z.kind))];
  checks.push(badKinds.length ? bad(`ห้องข้างในห้ามมี zone ชนิด ${badKinds.join(",")}  (เป็นของแผนที่เมือง)`) : ok("ไม่มี zone ของแผนที่เมือง (edge/lot/level) ปนอยู่"));

  // 3. spawn ยืนได้ ไม่ทับตัวประตู
  const entry = map.spawns.get("entry");
  if (entry) {
    const box = boxOf({ x: entry.x, y: entry.y, level: entry.level ?? 0 }, PARAMS);
    const onDoor = map.doors.some((d) => entry.x >= d.x && entry.x < d.x + d.w && entry.y >= d.y && entry.y < d.y + d.h);
    const isBlocked = blocked(map, box, entry.level ?? 0);
    checks.push(!isBlocked && !onDoor ? ok("จุด entry ยืนได้ ไม่ทับกำแพง/ประตู") : bad(`จุด entry ${isBlocked ? "ทับกำแพง" : "ทับตัวประตู"} — ผู้เล่นจะเด้งออกทันทีที่เกิด`));
  }

  // 5. ไม่มีพื้นที่ตัน (flood fill จาก entry) — ช่องตันต้องมีชื่อใน Zones (ตั้งใจ เช่นห้องขัง)
  if (entry) {
    const start: TileXY = { tx: Math.floor(entry.x / map.tile), ty: Math.floor(entry.y / map.tile) };
    const reach = reachable(map, start);
    const dead: TileXY[] = [];
    for (let ty = 0; ty < map.rows; ty++)
      for (let tx = 0; tx < map.cols; tx++) {
        if (tileSolid(map, { tx, ty }) || reach.has(ty * map.cols + tx)) continue;
        const named = raw.zoneKinds.some((z) => z.name && tx * map.tile < z.x + z.w && (tx + 1) * map.tile > z.x && ty * map.tile < z.y + z.h && (ty + 1) * map.tile > z.y);
        if (!named) dead.push({ tx, ty });
      }
    checks.push(!dead.length ? ok("เดินถึงทุกช่องที่เดินได้จาก entry") : bad(`มีพื้นที่ตันที่ยังไม่มีชื่อใน Zones ${dead.length} ช่อง (เช่น ${dead[0]!.tx},${dead[0]!.ty})`));
  }

  // 6. interact ไม่ทับกำแพง ไม่ซ้อนกันเอง
  const tileOf = (v: number) => Math.floor(v / map.tile);
  const hitsWall = (r: RawInteract) => {
    for (let ty = tileOf(r.y); ty <= tileOf(r.y + r.h - 1); ty++) for (let tx = tileOf(r.x); tx <= tileOf(r.x + r.w - 1); tx++) if (tileSolid(map, { tx, ty })) return true;
    return false;
  };
  const overlaps = (a: RawInteract, b: RawInteract) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const badInteract = raw.interacts.find(hitsWall);
  const overlapPair = raw.interacts.some((a, i) => raw.interacts.some((b, j) => j > i && overlaps(a, b)));
  if (!raw.interacts.length) checks.push(warn("ยังไม่มีจุด interact ในห้องนี้"));
  else checks.push(!badInteract && !overlapPair ? ok(`จุด interact ${raw.interacts.length} จุด ไม่ทับกำแพง/กันเอง`) : bad(`จุด interact "${badInteract?.name ?? "?"}" ทับกำแพง หรือมีจุดซ้อนทับกัน`));

  // 7. Props มีไฟล์จริง (หรือเป็น placeholder ระบุเลข issue)
  const placeholders = raw.props.filter((p) => p.placeholder);
  const missing = raw.props.filter((p) => !p.placeholder && !existsSync(path.join(FURNITURE_DIR, `${p.name}.png`)));
  if (!raw.props.length) checks.push(warn("ยังไม่มีพร็อพ (เลเยอร์ Props ว่าง)"));
  else checks.push(!missing.length ? ok(`พร็อพทุกชิ้นมีไฟล์จริง${placeholders.length ? ` (เหลือ placeholder ${placeholders.length} ชิ้น)` : ""}`) : bad(`พร็อพไม่มีไฟล์จริงและไม่ได้ทำ placeholder: ${missing.map((p) => p.name).join(", ")}`));
  for (const ph of placeholders) checks.push(warn(`placeholder "${ph.name}" รอภาพจาก #${ph.issue ?? "?"} — ห้ามลบ devOnly/draft จนกว่าจะมีภาพจริง`));

  // 8. ลงทะเบียนใน buildings.json
  const building = findBuilding(roomId);
  checks.push(building ? ok(`ลงทะเบียนเป็นอาคาร "${building.key}" ใน buildings.json`) : bad(`ไม่มีห้องนี้ใน buildings.json (เพิ่มชนิดอาคารที่ room="${roomId}")`));
  if (building && !map.properties.devOnly) {
    try { loadMaps(undefined, { includeDev: false }).get(roomId); checks.push(ok("โหลดผ่านในโหมด production (ไม่มี devOnly แล้ว)")); }
    catch (e) { checks.push(bad(`โหมด production โหลดไม่ขึ้น: ${(e as Error).message}`)); }
  }

  // 4 + 9: เดินจริงจาก entry → ทุกจุด interact → ออกประตู → เช็กโผล่หน้าล็อตจริง
  const walked: TileXY[] = [];
  if (entry && map.doors.length === 1) {
    const m = createMovement(maps, PARAMS, { zone: roomId, spawn: "entry" });
    const p: Mover = { zone: "", x: 0, y: 0, facing: "down", moving: false, away: false, level: 0 };
    m.spawn(p, "a");
    let allReached = true;
    for (const t of raw.interacts) {
      const reached = walkTo(m, p, roomId, t.x + t.w / 2, t.y + t.h / 2);
      if (!reached) allReached = false;
      walked.push({ tx: Math.floor(p.x / map.tile), ty: Math.floor(p.y / map.tile) });
    }
    const door = map.doors[0]!;
    const reachedDoor = walkTo(m, p, roomId, door.x + door.w / 2, door.y + door.h / 2, 600);
    if (p.zone === roomId) { m.setIntent("a", { dx: 0, dy: 1 }); for (let i = 0; i < 30 && p.zone === roomId; i++) m.tick([["a", p]], 50); m.stop("a"); }
    const exited = p.zone !== roomId;
    // `outside` = null จนกว่าอาคารนี้จะมีล็อตจริง (#172) — เหยียบประตูตอนนี้แล้ว "ไม่ออก" เป็นเรื่องปกติ ไม่ใช่บั๊กของห้อง (ดู enter() ใน service.ts)
    const outside = map.outside;
    if (!reachedDoor) checks.push(bad("เดินจาก entry ไปหน้าประตูไม่ถึง (ติดกำแพง หรือเดินไม่ถึง)"));
    else if (!allReached) checks.push(bad("เดินจาก entry ไปจุด interact บางจุดไม่ถึง"));
    else if (outside) checks.push(exited ? ok("เดินจาก entry ไปทุกจุด interact แล้วออกประตูได้จริง") : bad("มีล็อตแล้วแต่เหยียบประตูไม่ออก (เช็ก door/outside ของห้องนี้)"));
    else checks.push(warn("เดินจาก entry ไปทุกจุด interact และถึงหน้าประตูได้ — ยังทดสอบ 'ออกไปจริง' ไม่ได้เพราะอาคารนี้ยังไม่มีล็อตในผังเมือง (รอ #172)"));

    if (exited && outside) {
      const close = Math.abs(p.x - outside.x) < 64 && Math.abs(p.y - outside.y) < 64 && p.zone === outside.map;
      checks.push(close ? ok(`ออกไปโผล่หน้าล็อตจริงที่ "${outside.map}"`) : bad(`ออกจากห้องแล้วตำแหน่งไม่ตรงหน้าล็อต (ได้ ${p.zone} ${Math.round(p.x)},${Math.round(p.y)} ≠ ${outside.map} ${outside.x},${outside.y})`));
    } else if (!building) checks.push(warn("ยังไม่ได้ลงทะเบียนอาคาร — เช็กประตูฝั่งเมืองไม่ได้จนกว่าจะเพิ่มใน buildings.json"));
    else if (!building.hasLot) checks.push(warn(`อาคาร "${building.key}" ยังไม่มีล็อตในผังเมือง — รอ #172 (ไม่ใช่บั๊กของห้องนี้)`));
    else if (!outside) checks.push(bad(`อาคาร "${building.key}" มีล็อตแล้วแต่ room.outside ยังไม่ถูกตั้ง (เช็ก buildings.json/placeAll)`));
  } else {
    checks.push(bad("ข้ามการเดินจำลอง — ต้องมี entry และ door ถูกต้องก่อน (ดูข้อ 2/3)"));
  }

  return { roomId, checks, path: walked };
}

// ---------- แสดงผล: ผังข้อความ ----------
export function asciiMap(map: GameMap, raw: RawRoom, walked: TileXY[]): string[] {
  const pathSet = new Set(walked.map((t) => `${t.tx},${t.ty}`));
  const doorTiles = new Set(map.doors.map((d) => `${Math.floor(d.x / map.tile)},${Math.floor(d.y / map.tile)}`));
  const spawnTiles = new Set([...map.spawns.values()].map((s) => `${Math.floor(s.x / map.tile)},${Math.floor(s.y / map.tile)}`));
  const interactAt = (tx: number, ty: number) => raw.interacts.find((i) => tx * map.tile < i.x + i.w && (tx + 1) * map.tile > i.x && ty * map.tile < i.y + i.h && (ty + 1) * map.tile > i.y);
  const LETTER: Record<string, string> = { counter: "C", sign: "G", buybox: "B", npc: "N" };
  const rows: string[] = [];
  for (let ty = 0; ty < map.rows; ty++) {
    let row = "";
    for (let tx = 0; tx < map.cols; tx++) {
      const key = `${tx},${ty}`, ia = interactAt(tx, ty);
      row += doorTiles.has(key) ? "D" : spawnTiles.has(key) ? "S" : ia ? (LETTER[ia.name] ?? "I") : tileSolid(map, { tx, ty }) ? "#" : pathSet.has(key) ? "*" : ".";
    }
    rows.push(row);
  }
  return rows;
}

// ---------- แสดงผล: ภาพ PNG จาก tile จริง + พร็อพจริง + ทับจุดตรวจ ----------
export async function render(roomId: string, map: GameMap, raw: RawRoom, walked: TileXY[]): Promise<string> {
  const tile = map.tile, W = map.cols * tile, H = map.rows * tile, COLS = 16;
  const groundLayer = flatten(roomJson(roomId).layers ?? []).find((l) => l.name === "Ground" && l.type === "tilelayer") as unknown as { data?: number[] } | undefined;
  const ground = await readImage(path.resolve("public/game/tiles/ground.png"));
  const out: Rgba = { w: W, h: H, data: new Uint8Array(W * H * 4) };
  const put = (x: number, y: number, c: readonly [number, number, number, number]) => { if (x >= 0 && y >= 0 && x < W && y < H) out.data.set(c, (y * W + x) * 4); };
  const blit = async (file: string, cx: number, by: number, alpha = 1) => {
    const img = await readImage(file);
    for (let y = 0; y < img.h; y++)
      for (let x = 0; x < img.w; x++) {
        const i = (y * img.w + x) * 4, a = img.data[i + 3]!;
        if (a) put(Math.round(cx - img.w / 2) + x, Math.round(by - img.h) + y, [img.data[i]!, img.data[i + 1]!, img.data[i + 2]!, Math.round(a * alpha)]);
      }
  };
  for (let ty = 0; ty < map.rows; ty++)
    for (let tx = 0; tx < map.cols; tx++) {
      const gid = groundLayer?.data?.[ty * map.cols + tx] ?? 0;
      for (let y = 0; y < tile; y++)
        for (let x = 0; x < tile; x++) {
          if (!gid) { put(tx * tile + x, ty * tile + y, [60, 20, 60, 255]); continue; }
          const idx = gid - 1, col = idx % COLS, row = Math.floor(idx / COLS), si = ((row * tile + y) * ground.w + (col * tile + x)) * 4;
          put(tx * tile + x, ty * tile + y, [ground.data[si]!, ground.data[si + 1]!, ground.data[si + 2]!, 255]);
        }
    }
  for (let ty = 0; ty < map.rows; ty++) for (let tx = 0; tx < map.cols; tx++) if (tileSolid(map, { tx, ty })) for (let y = 4; y < tile - 4; y += 2) for (let x = 4; x < tile - 4; x += 2) put(tx * tile + x, ty * tile + y, [200, 40, 40, 90]);
  for (const pr of raw.props) {
    const file = path.join(FURNITURE_DIR, `${pr.name}.png`);
    if (existsSync(file)) await blit(file, pr.x, pr.y, pr.placeholder ? 0.5 : 1);
    else for (let y = -16; y < 0; y++) for (let x = -16; x < 16; x++) put(Math.round(pr.x + x), Math.round(pr.y + y), [180, 60, 200, pr.placeholder ? 110 : 200]);
  }
  const zoneColor = (kind: string): readonly [number, number, number, number] => (kind === "spawn" ? [70, 200, 110, 230] : kind === "door" ? [230, 200, 60, 230] : kind === "interact" ? [70, 150, 230, 200] : [160, 160, 160, 150]);
  for (const z of raw.zoneKinds) {
    const c = zoneColor(z.kind), w = Math.max(z.w, 6), h = Math.max(z.h, 6);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x < 2 || y < 2 || x >= w - 2 || y >= h - 2) put(Math.round(z.x + x), Math.round(z.y + y), c);
  }
  for (const t of walked) put(t.tx * tile + tile / 2, t.ty * tile + tile / 2, [255, 255, 255, 180]);
  const slug = roomId.replace(/^interior-/, "").replace(/-t1$/, "");
  const out_ = path.resolve(`art/inbox/interior-${slug}.png`);
  await writePng(out_, out);
  return out_;
}

export function listInteriorRooms(filter?: string): string[] {
  const all = readdirSync(MAPS_DIR).filter((f) => f.startsWith("interior-") && f.endsWith(".tmj")).map((f) => f.replace(/\.tmj$/, "")).sort();
  if (!filter) return all;
  if (!all.includes(filter)) throw new Error(`ไม่มีห้อง "${filter}" ใน ${MAPS_DIR} (ตัวเลือก: ${all.join(", ")})`);
  return [filter];
}
