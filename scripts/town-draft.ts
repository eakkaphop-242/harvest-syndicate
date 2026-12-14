/**
 * pnpm town:draft — ร่างแมพเมือง (ผังแบบ A · ถนน/คลองโค้ง + ย่านบ้านผู้เล่น + ดอย/น้ำพุร้อน/ชายหาด · docs/game-design/29)
 *   → public/game/maps/town-{civic,plaza,docks}.tmj + farm-lane-1 / mountain / beach.tmj + town.world + ห้องข้างใน interior-*.tmj (ห้องเปล่า)
 *   → art/inbox/town-draft.png (มีป้าย) · -route.png (ทางไปบ้านผู้เล่น) · -evening · -night · -winter
 * วาดทั้งโลกในพิกัดเดียวแล้วค่อยตัดเป็นชิ้น → รอยต่อชิ้นตรงกันเสมอ · ช่องต่อหาให้เองจากช่องที่เดินได้ทั้งสองฝั่ง
 * เป็น "ร่าง" (devOnly) รันซ้ำ = ทับของเดิม — พอผังผ่านแล้วแก้ต่อใน Tiled และเลิกใช้สคริปต์นี้
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { BALANCE } from "../src/shared/balance-config.js";
import type { BuildingsFile } from "../src/shared/town.js";
import { readImage } from "./lib/image-io.js";
import { EVENING, NIGHT, lit } from "./lib/light.js";
import type { Rgba } from "./lib/pixelize.js";
import { props as makeProps } from "./lib/props.js";
import { PARAPET, T, blank, blit, buildTileset, parseGround, resolveCell, type Terrain, type TileInfo } from "./lib/tiles.js";

const MAPS = "public/game/maps", INBOX = "art/inbox";
const json = JSON.parse(readFileSync("art/ground.json", "utf8"));
const pal = parseGround(json), palW = parseGround(json, "winter");
const tiles = buildTileset(pal), winter = buildTileset(palW);
const idOf = new Map(tiles.map((t, i) => [t.name, i]));
const id = (n: string) => { const i = idOf.get(n); if (i === undefined) throw new Error(`ไม่มีช่อง ${n}`); return i; };
const data = JSON.parse(readFileSync(`${MAPS}/buildings.json`, "utf8")) as BuildingsFile;

type Pt = [number, number];
type Rect = { x: number; y: number; w: number; h: number };
const AROUND = [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => [a, b] as const));
const rnd = (x: number, y: number, s: number) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// ---------- ชิ้นแมพ (พิกัดโลก หน่วยช่อง) ----------
/** โลกเริ่มที่ (X0, Y0) — เมืองอยู่ที่ 0,0 เหมือนเดิม ดอยอยู่เหนือขึ้นไป (y ติดลบ) ชายหาดอยู่ตะวันตก (x ติดลบ) */
const X0 = -40, Y0 = -44, X1 = 170, Y1 = 80, W = X1 - X0, H = Y1 - Y0;
const at = (x: number, y: number) => (y - Y0) * W + x - X0;
const PIECES = [
  { name: "mountain", x: 0, y: -44, w: 52, h: 44 },
  { name: "beach", x: -40, y: 52, w: 40, h: 28 },
  { name: "town-civic", x: 0, y: 0, w: 52, h: 17 },
  { name: "town-plaza", x: 0, y: 17, w: 52, h: 39 },
  { name: "town-docks", x: 0, y: 56, w: 52, h: 24 },
  { name: "farm-lane-1", x: 52, y: 12, w: 116, h: 54 },
];
const pieceAt = (x: number, y: number) => PIECES.find((p) => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h);

// ---------- เส้นโค้ง ----------
/** Catmull-Rom → จุดถี่ ๆ */
function curve(p: Pt[]): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] ?? p[i]!, b = p[i]!, c = p[i + 1]!, d = p[i + 2] ?? c;
    for (let k = 0; k < 14; k++) {
      const t = k / 14, f = (q: 0 | 1) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3);
      out.push([f(0), f(1)]);
    }
  }
  return [...out, p.at(-1)!];
}
const near = (pts: Pt[], x: number, y: number) => { let d = 1e9; for (const [a, b] of pts) d = Math.min(d, Math.hypot(a - x, b - y)); return d; };

// ---------- แม่น้ำจากดอย → คลอง → ทะเล ----------
const CANAL: Pt[] = [[40.5, -60], [40.5, -3], [38.5, 4], [35.5, 9], [35.5, 41], [34.5, 47], [33.5, 52], [33.5, 90]];
function canalX(y: number) { // ศูนย์กลางเป็น n+0.5 เสมอ → กว้าง 4 จุดมุมเท่ากันตลอด
  const i = Math.max(0, CANAL.findIndex(([, b], k) => y >= b && y <= (CANAL[k + 1]?.[1] ?? 1e9)));
  const [a, b] = [CANAL[i]!, CANAL[i + 1]!];
  return Math.floor(a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1])) + 0.5;
}
const CX0 = 34, CX1 = 37; // ช่วงตรงกลางเมือง (สะพาน/น้ำตก)
/** น้ำคลองอยู่ระหว่างสะพานต้นคลองกับสะพานปากคลอง (พื้นสะพานบังรอยต่อสีน้ำพอดี) */
const RIVER_BRIDGE = -6, MOUTH_BRIDGE = 60;
const step = (t: [number, number][]) => (x: number) => t.find(([to]) => x < to)![1];
const quay = step([[2, 99], [4, 66], [7, 65], [27, 64], [30, 65], [40, 64], [44, 63], [47, 64], [999, 99]]);
const wallTop = step([[7, 20], [10, 21], [13, 22], [23, 23], [26, 22], [29, 21], [42, 20], [46, 19], [999, 18]]);
/** หน้าผาดอย 3 ชั้น: นูนมาทางเมืองตรงกลาง แล้วโค้งถอยขึ้นเหนือทั้งสองข้าง (เปลี่ยนทีละ 1 ช่องเสมอ) · ตรงบันได/น้ำตกต้องเรียบ */
const hill = (base: number, half: number, slope: number, bumps: [number, number, number][]) => (x: number) => {
  const d = Math.abs(x - 22) - half;
  let y = base - Math.max(0, Math.floor(d / slope));
  for (const [cx, w, dir] of bumps) y += dir * Math.max(0, Math.floor((w - Math.max(1.5, Math.abs(x - cx))) / 2.2));
  return y;
};
const CLIFFS = [
  hill(-14, 23, 3.4, [[29.5, 6, 1], [-2, 7, 1], [17.5, 5, -1], [66, 9, 1], [-22, 9, 1], [92, 12, 1]]),
  hill(-26, 22, 2.6, [[5, 7, 1], [21.5, 4, -1], [58, 7, 1], [-14, 8, 1]]),
  hill(-38, 21, 2.2, [[14, 9, 1], [27, 7, -1]]),
];

/** มุมบกที่ก่อหินริมทะเล (ท่าเรือ + เขื่อนสองข้าง) */
const built = (i: number, j: number) => j > MOUTH_BRIDGE && i >= -3 && i <= 49 && !(i < 2 && j > 75) && !(i >= 47 && j > 76);
const mouth = (i: number, j: number) => j > MOUTH_BRIDGE && Math.abs(i - 33.5) <= 1.6 + Math.max(0, (j - 62) * 0.9);
/** แนวน้ำของหาดธรรมชาติ: ตะวันตก (หาดโค้ง) / ตะวันออก (หาดแคบหลังย่านฟาร์ม) */
const shore = (i: number) => (i < 0 ? 67.5 + 4.5 * Math.cos((i + 21) / 8.5) : 73.5 + 1.6 * Math.sin(i / 7));
const pool = (i: number, j: number) => Math.hypot((i - 40.5) / 5.2, (j + 9) / 2.6) <= 1 && j < RIVER_BRIDGE;
type Water = "canal" | "shallow" | "sea" | null;
function water(i: number, j: number): Water {
  if (j > MOUTH_BRIDGE && i >= -3 && i <= 49) return mouth(i, j) || j >= quay(i) ? "sea" : i < 2 && j > 75 ? "sea" : i >= 47 && j > 76 ? "sea" : null;
  if (j > MOUTH_BRIDGE) return j >= shore(i) + 3 ? "sea" : j >= shore(i) ? "shallow" : null;
  if (j < RIVER_BRIDGE + 1) return Math.abs(i - canalX(j)) <= 1.6 || pool(i, j) ? "shallow" : null;
  if (j === wallTop(CX0) + 1 || j === wallTop(CX0) + 2) return null; // น้ำตกในเมืองบังอยู่
  return Math.abs(i - canalX(j)) <= 1.6 ? "canal" : null;
}
const sandy = (i: number, j: number) => j > (i > -13 && i < 0 ? 62 - Math.max(0, -8 - i) : 50) && !AROUND.some(([a, b]) => built(i + a, j + b)) && (i < -3 || i > 49) && j >= shore(i) - (i < 0 ? 8.5 : 4.5) + (rnd(i, j, 8) - 0.5);

// ---------- ล็อตอาคาร ----------
type Lot = Rect & { name: string; piece: string };
const lots: Lot[] = [];
const lot = (name: string, x: number, y: number, w: number, h: number) => lots.push({ name, x, y, w, h, piece: pieceAt(x, y)!.name });
lot("hall", 13, 10, 10, 4); lot("clinic", 24, 8, 8, 4); lot("museum", 41, 7, 10, 5);
lot("seed", 3, 27, 7, 3); lot("carpenter", 24, 27, 8, 3); lot("smith", 1, 36, 8, 3); lot("food", 11, 38, 3, 2);
lot("pet", 24, 43, 6, 3); lot("ranch", 4, 48, 8, 4); lot("stall-1", 10, 44, 3, 2); lot("stall-2", 13, 45, 3, 2); lot("auction", 20, 49, 9, 4);
lot("police", 43, 28, 8, 4); lot("home-1", 41, 43, 6, 3); lot("home-2", 46, 49, 5, 3); lot("home-3", 39, 51, 5, 3);
lot("black-market", 1, 58, 3, 3); lot("bait", 7, 58, 7, 3); lot("tailor", 21, 58, 6, 3);
const kindAt = (l: Lot) => data.lots?.[l.piece]?.[l.name] ?? null;
const doorX = (l: Lot) => { const k = kindAt(l), b = k ? data.buildings![k]! : null; return b ? l.x + Math.floor((l.w - b.size[0]) / 2) + (b.doorTx ?? Math.floor(b.size[0] / 2)) + 0.5 : l.x + l.w / 2; };

// ---------- ที่ดินผู้เล่น 8 ผืน (24×18 ใหญ่แต่แรก เปิดทีละส่วน 6 ระดับ · docs/core/14 · BALANCE.land) ----------
const [PLOT_W, PLOT_H] = BALANCE.land.fullTiles;
/** ส่วนที่เปิดในระดับ i+1 → สี่เหลี่ยมในโลก (ข้อมูลนับจากมุมซ้ายด้านติดซอย) */
const landRect = (h: Home, i: number): Rect => { const l = BALANCE.land.levels[i]!; return { x: h.x + l.x, y: h.lane === "S" ? h.y + h.h - l.depth - l.h : h.y + l.depth, w: l.w, h: l.h }; };
// ในแปลงมี บ้าน 5×3 · แปลงผัก 4×4 · Silo 2×2 · คลังของ 5×3 · Shipping Bin 2×1 และทางเดินถึงทุกอย่าง
type Store = "silo" | "barn" | "shippingBin";
type Home = Rect & { n: number; lane: "S" | "N"; gate: number; hx: number; hy: number; fx: number; fy: number; stores: [Store, number, number][] };
const STORE: Record<Store, { sprite: string; w: number; h: number }> = { silo: { sprite: "silo", w: 2, h: 2 }, barn: { sprite: "storage-barn", w: 5, h: 3 }, shippingBin: { sprite: "shipping-bin", w: 2, h: 1 } };
const homes: Home[] = [];
for (let c = 0; c < 4; c++)
  for (const lane of ["S", "N"] as const) {
    const S = lane === "S", x = 65 + c * 25, y = S ? 15 : 41, b = S ? y + PLOT_H - 9 : y; // ประตูรั้วอยู่ด้านติดซอย: S = ล่าง · N = บน · b = แถวบนสุดของส่วนระดับ 1
    homes.push({ n: c * 2 + (S ? 1 : 2), x, y, w: PLOT_W, h: PLOT_H, lane, gate: x + 6.5, hx: x, hy: b + (S ? 2 : 5), fx: x + 8, fy: b + (S ? 5 : 0),
      stores: S ? [["barn", x + 6, b + 2], ["silo", x, b + 7], ["shippingBin", x + 3, b + 8]] : [["barn", x + 7, b + 6], ["silo", x, b + 1], ["shippingBin", x + 3, b]] });
  }
homes.sort((a, b) => a.n - b.n);
for (const h of homes) lot(`home-${h.n}`, h.hx, h.hy, 5, 3);
const OWNED = 4; // ภาพตัวอย่าง: เริ่ม 3–4 คน อยู่แปลงติดปากซอย
const SHOW_LEVEL = [3, 1, 2, 4]; // ภาพตัวอย่าง: ระดับที่ดินของ 4 คนนี้ (ไม่ลงไฟล์แมพ)

// ---------- ถนน ----------
const PC: Pt = [18, 34.5], FC: Pt = [18, 18.5], GATE: Pt = [58, 37];
const roads: { pts: Pt[]; w: number }[] = [];
const road = (w: number, ...pts: Pt[]) => roads.push({ pts: curve(pts), w });
road(3, FC, PC);
road(1.9, PC, [28, 36.3], [35, 36], [43, 36], [48, 37], [53, 37], GATE); // ถนนหลัก จัตุรัส → สะพาน → ย่านบ้าน
road(1.7, PC, [10, 41], [4, 41.5], [-2, 43], [-14, 41], [-30, 44]);
road(1.7, [18, 42], [17.5, 47], [16.5, 53], [17.5, 59], [17, 64]);
road(1.6, FC, [10, 17], [6, 13], [6.5, 6], [5, 0], [5.5, -6], [10, -10], [10, -17]);
road(1.5, [10, -17], [14, -19.5], [17, -21], [16, -24], [16, -29], [19, -31.5], [26, -31], [30, -29.5]); // ขึ้นชั้นสอง → จุดชมวิว
road(1.4, [12, -18], [18, -16.3], [24, -17.5], [29, -20.5], [30, -22]); // น้ำพุร้อน → ปากเหมือง
road(1.4, [5.5, -5], [16, -4.6], [28, -5.6], [36, -5], [43, -5], [48, -4.5]); // ตีนดอย ข้ามต้นคลอง
road(1.6, FC, [25, 16], [33, 15.2], [38, 15.2], [46, 13.5], [49, 13.5]);
const bank = (side: -1 | 1, y0: number, y1: number): Pt[] => { const o: Pt[] = []; for (let y = y0; y <= y1; y++) o.push([canalX(y) + side * 3.6, y]); return o; };
roads.push({ pts: bank(-1, 25, 61), w: 1.3 }, { pts: bank(1, 24, 61), w: 1.3 });
road(1.4, [38.5, 47], [43.5, 47.4], [48.5, 53.5], [44, 56.5], [38, 57]);
road(2, [-9, 60.5], [-4, 61.5], [0, 62], [12, 62], [26, 62], [31, 61], [37, 61], [44, 60.8], [48, 61]); // เลียบท่า ข้ามปากคลอง
road(1.6, [-0.8, 62], [-0.8, 75]); road(1.2, [48, 61], [48, 76]); // บนเขื่อนหิน
road(1.1, [2.5, 62], [2.5, 60]);
road(1.9, GATE, [75, 37.3], [95, 36.7], [115, 37.2], [135, 36.8], [155, 37], [162, 37]); // ซอย 1
for (const l of lots) { // ทางเชื่อมหน้าประตู → ถนนใกล้สุด (ข้ามที่ว่าง)
  if (!kindAt(l)) continue;
  const a: Pt = [doorX(l), l.y + l.h + 0.6]; let b: Pt = a, best = 1e9;
  for (const r of roads) for (const q of r.pts) { const d = Math.hypot(q[0] - a[0], (q[1] - a[1]) * (q[1] < a[1] - 0.5 ? 3 : 1)); if (d < best) { best = d; b = q; } }
  road(1.1, a, b);
}
for (const h of homes.slice(0, OWNED)) // ประตูรั้ว → หน้าบ้าน
  road(0.8, [h.gate, h.lane === "S" ? h.y + h.h + 3 : h.y - 3], [h.gate, h.hy + 3.2], [h.hx + 2.5, h.hy + 3.2]);
// ลานหินรอบกลุ่มอาคาร (ย่านร้านแน่นแบบเมือง ไม่ใช่บ้านกลางทุ่ง)
const YARDS: [number, number, number][] = [[6, 31.5, 4.6], [5, 40, 4.5], [27, 31, 5], [28, 41, 4.5], [27, 47.5, 4.6], [12.5, 46.5, 4.4], [9, 52.5, 4.2], [24, 54, 4.6], [44, 33, 4.2], [44, 47, 4], [9, 60, 5], [24, 60.5, 4.5], [27, 13, 4], [46, 13, 4], [163, 37, 3.2]];
const roadDist = (x: number, y: number) => { let d = 1e9; for (const [a, b, r] of YARDS) d = Math.min(d, Math.hypot(x - a, y - b) - r); for (const r of roads) d = Math.min(d, near(r.pts, x, y) - r.w); return Math.min(d, Math.hypot(x - PC[0], y - PC[1]) - 9.2, Math.hypot(x - FC[0], y - FC[1]) - 5.3, Math.hypot(x - GATE[0], y - GATE[1]) - 3.6); };
/** พื้นบก (ยังไม่คิดน้ำ) แล้วบังคับให้คู่ที่ไม่มีขอบต่อมีหญ้าคั่น */
const grid = <V,>(f: (i: number, j: number) => V) => { const a: V[] = []; for (let j = Y0; j <= Y1; j++) for (let i = X0; i <= X1; i++) a.push(f(i, j)); return (i: number, j: number) => a[(Math.min(Y1, Math.max(Y0, j)) - Y0) * (W + 1) + Math.min(X1, Math.max(X0, i)) - X0]!; };
const wet = grid(water);
const raw = grid((i, j): Terrain => (built(i, j) || roadDist(i, j) + (rnd(i, j, 5) - 0.5) * 0.5 <= 0 ? "path" : sandy(i, j) ? "sand" : "grass"));
const land = grid((i, j): Terrain => {
  if (raw(i, j) !== "path" || built(i, j)) return raw(i, j);
  return AROUND.some(([a, b]) => raw(i + a, j + b) === "sand" || wet(i + a, j + b) === "shallow") ? "grass" : "path";
});
const terrain = grid((i, j): Terrain => { const w = wet(i, j); return w === "sea" || w === "shallow" ? w : land(i, j); });
const paved = (i: number, j: number) => Math.hypot(i - PC[0], j - PC[1]) <= 8.1 || Math.hypot(i - FC[0], j - FC[1]) <= 4.3 || (Math.abs(i - 18) <= 2.6 && j > 18 && j < 34) || Math.hypot(i - GATE[0], j - GATE[1]) <= 2.7;

// ---------- เลเยอร์ช่อง ----------
/** `Snow` = กองหิมะ ใส่ property `season = winter` → client เปิดเฉพาะฤดูหนาว */
const LAYERS = ["Ground", "Water", "Snow", "Walls", "Bridge", "Above"] as const;
type Layer = (typeof LAYERS)[number];
const layers = Object.fromEntries(LAYERS.map((l) => [l, Array(W * H).fill(-1) as number[]])) as Record<Layer, number[]>;
const put = (l: Layer, x: number, y: number, n: string) => { if (x >= X0 && x < X1 && y >= Y0 && y < Y1) layers[l][at(x, y)] = id(n); };
let solid: Rect[] = [];
const block = (x: number, y: number, w: number, h: number) => { solid.push({ x, y, w, h }); };
const corner4 = (x: number, y: number, f: (i: number, j: number) => boolean) => [f(x, y), f(x + 1, y), f(x + 1, y + 1), f(x, y + 1)].map((v) => (v ? 0 : 1)).join("");
const misfit: string[] = [];
for (let y = Y0; y < Y1; y++)
  for (let x = X0; x < X1; x++) {
    const cs = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]] as Pt[];
    const wets = cs.map(([i, j]) => wet(i, j)), n = Math.floor(rnd(x, y, 1) * 1000);
    const canal = y > RIVER_BRIDGE && y <= MOUTH_BRIDGE && x < 52 && wets.some(Boolean);
    const stone = !canal && wets.some(Boolean) && cs.some(([i, j]) => !wet(i, j) && built(i, j));
    let g = cs.map(([i, j]) => (canal ? land(i, j) : terrain(i, j))) as Terrain[];
    if (stone) g = ["path", "path", "path", "path"];
    try { layers.Ground[at(x, y)] = resolveCell(tiles, g as [Terrain, Terrain, Terrain, Terrain], n); }
    catch { misfit.push(`${x},${y}:${g.join("/")}`); layers.Ground[at(x, y)] = resolveCell(tiles, [g[0]!, g[0]!, g[0]!, g[0]!], n); }
    const c = wets.map((v) => (v ? 0 : 1)).join(""), p = corner4(x, y, paved);
    if (canal) put("Water", x, y, `canal-${c}`);
    else if (stone) put("Water", x, y, `quay-${c}`);
    else if (p !== "1111") put("Water", x, y, `plaza-${p}`);
  }
if (misfit.length) console.log(`⚠️ ช่องที่ไม่มีขอบต่อ ${misfit.length}: ${misfit.slice(0, 6).join(" · ")}`);
const holes: Rect[] = []; // ที่เดินได้เหนือน้ำ (สะพานเรียบ/ท่าเรือ)
const minus = (r: Rect, h: Rect): Rect[] => {
  const x1 = Math.max(r.x, h.x), y1 = Math.max(r.y, h.y), x2 = Math.min(r.x + r.w, h.x + h.w), y2 = Math.min(r.y + r.h, h.y + h.h);
  if (x1 >= x2 || y1 >= y2) return [r];
  return [{ x: r.x, y: r.y, w: r.w, h: y1 - r.y }, { x: r.x, y: y2, w: r.w, h: r.y + r.h - y2 }, { x: r.x, y: y1, w: x1 - r.x, h: y2 - y1 }, { x: x2, y: y1, w: r.x + r.w - x2, h: y2 - y1 }].filter((q) => q.w > 0.001 && q.h > 0.001);
};

// กำแพงกันดิน/หน้าผาไล่ระดับ + บันได + น้ำตก
const ST0 = 15, ST1 = 20;
function terrace(kind: "wall" | "cliff", topAt: (x: number) => number, st: [number, number] | null, fall: [number, number], fallName: string, end = X1) {
  for (let x = X0; x < end; x++) {
    const t = topAt(x), l = topAt(x - 1) < t, r = topAt(x + 1) < t, stair = st && x >= st[0] && x <= st[1];
    ["top", "body", "base"].forEach((row, k) => {
      if (x >= fall[0] && x < fall[1]) put("Walls", x, t + k, `${fallName}-${["top", "body", "foam"][k]}`);
      else if (stair) put("Walls", x, t + k, `stairs-${row}-${x === st[0] ? "l" : x === st[1] ? "r" : "m"}`);
      else put("Walls", x, t + k, `${kind}-${row}-${l ? "l" : r ? "r" : "m"}`);
    });
    if (l) put("Walls", x, t - 1, `${kind}-edge-w`);
    if (r) put("Walls", x, t - 1, `${kind}-edge-e`);
    if (!stair) block(x, t + 0.3, 1, 2.4);
  }
  if (st) { const t = topAt(st[0]); block(st[0], t + 0.3, 0.2, 2.4); block(st[1] + 0.8, t + 0.3, 0.2, 2.4); }
}
terrace("wall", wallTop, [ST0, ST1], [CX0, CX1], "canalfall", 52);
terrace("cliff", CLIFFS[0]!, [8, 11], [39, 42], "waterfall");
terrace("cliff", CLIFFS[1]!, [14, 17], [39, 42], "waterfall");
terrace("cliff", CLIFFS[2]!, null, [39, 42], "waterfall");

// สะพานเรียบข้ามน้ำ 3 จุด: ต้นคลอง (ตีนดอย) · ลานบน · ปากคลอง (เลียบท่า)
for (const FY of [RIVER_BRIDGE, 14, MOUTH_BRIDGE]) {
  const x0 = canalX(FY) - 1.5, x1 = x0 + 3;
  for (let x = x0 - 1; x <= x1; x++) {
    put("Bridge", x, FY, "bridge-deck-n"); put("Bridge", x, FY + 1, "bridge-deck-s");
    put("Bridge", x, FY + 2, x === x0 - 1 || x === x1 ? "bridge-pier" : `bridge-arch-${["l", "m", "r"][x - x0]}`);
  }
  holes.push({ x: x0 - 1, y: FY, w: 5, h: 2 });
  block(x0 - 1, FY, 5, PARAPET.n / T); block(x0 - 1, FY + 2 - PARAPET.s / T, 5, PARAPET.s / T);
}

// สะพานหลักยกสูง ลอดใต้ได้
const BY = 35, BX0 = CX0 - 4, BX1 = CX1 + 3;
["pier", "l", "r", "pier", "l", "m", "r", "pier", "l", "r", "pier"].forEach((f, i) => {
  const x = BX0 + i;
  put("Bridge", x, BY, "bridge-deck-n"); put("Bridge", x, BY + 1, "bridge-deck-s"); put("Bridge", x, BY + 2, f === "pier" ? "bridge-pier" : `bridge-arch-${f}`);
});
for (const c of [1, 2] as const)
  for (const [dy, part] of (["n", "s", "f"] as const).entries()) {
    put("Bridge", BX0 - 3 + c, BY + dy, `sidestairs-east-${c}-${part}`);
    put("Bridge", BX1 + 3 - c, BY + dy, `sidestairs-west-${c}-${part}`);
  }
for (const x of [BX0, BX1]) block(x, BY, 1, 2.8);
for (const x of [BX0 - 2, BX1 + 1]) { block(x, BY, 2, PARAPET.n / T); block(x, BY + 2 - PARAPET.s / T, 2, PARAPET.s / T + 0.8); }
const solid1: Rect[] = [
  { x: 0, y: 17, w: 52, h: BY - 17 + PARAPET.n / T }, { x: 0, y: BY + 2 - PARAPET.s / T, w: 52, h: 56 - BY - 2 + PARAPET.s / T },
  { x: 0, y: BY, w: BX0 - 2, h: 2 }, { x: BX1 + 3, y: BY, w: 52 - BX1 - 3, h: 2 },
];

// ท่าเรือไม้
const JETTIES: [number, number][] = [[8, 70], [20, 72]];
for (const [x0, end] of JETTIES) {
  for (let y = 63; y <= end; y++) ["l", "m", "r"].forEach((c, k) => put("Bridge", x0 + k, y, `jetty-${y === end ? "end" : "body"}-${c}`));
  holes.push({ x: x0 + 0.1, y: 63, w: 2.8, h: end + 0.7 - 63 });
}
// น้ำ = ทึบ ยกเว้นบนสะพานเรียบ/ท่า
for (let j = Y0; j <= Y1; j++)
  for (let i = X0; i <= X1; i++) {
    if (!wet(i, j)) continue;
    let k = i; while (k < X1 && wet(k + 1, j)) k++;
    let parts: Rect[] = [{ x: i - 0.5, y: j - 0.5, w: k - i + 1, h: 1 }];
    for (const h of holes) parts = parts.flatMap((r) => minus(r, h));
    solid.push(...parts); i = k;
  }

// ---------- ของตกแต่ง ----------
type Prop = { k: string; x: number; y: number };
const decor: Prop[] = [];
const prop = (k: string, x: number, y: number, c?: [number, number]) => { decor.push({ k, x, y }); if (c) block(x - c[0] / 2, y - c[1], c[0], c[1]); };
prop("fountain", 18, 37.2, [3.8, 2.6]);
for (const [x, y] of [[11.8, 31.5], [24.2, 31.5], [13, 41.2], [23, 41.2]] as Pt[]) prop("flowers", x, y, [1.9, 0.5]);
for (const [x, y] of [[14.2, 17], [21.8, 17]] as Pt[]) prop("flowers", x, y, [1.9, 0.5]);
for (const [x, y] of [[14, 29.5], [22, 29.5], [21.5, 43], [39.5, 30], [39.5, 41.5], [13.5, 61.6]] as Pt[]) prop("bench", x, y, [1.4, 0.4]);
prop("sign", 25.8, 34.4, [0.4, 0.3]); prop("sign", 46, 35, [0.4, 0.3]); prop("sign", 15, 43.8, [0.4, 0.3]);
prop("board", 61.6, 34.2, [2.8, 0.4]);
for (const y of [35.2, 39.9]) prop("pillar", 54, y, [0.8, 0.5]);
prop("crates", 5, 62.6, [1.7, 0.8]); prop("crates", 28.5, 60.4, [1.7, 0.8]); prop("crates", 46, 61, [1.7, 0.8]); prop("crates", 10.4, 36.6, [1.7, 0.8]); prop("crates", 22, 47.6, [1.7, 0.8]); prop("crates", 32.2, 28.6, [1.7, 0.8]);
decor.push({ k: "boat", x: 13, y: 70 }, { k: "boat", x: 25.2, y: 71.5 }, { k: "boat", x: 35.3, y: 50.8 });
for (const l of lots.filter((q) => q.name.startsWith("stall-"))) decor.push({ k: "stall-empty", x: l.x + l.w / 2, y: l.y + l.h });
const lamps: Pt[] = [];
const lamp = (x: number, y: number) => { put("Above", x, y - 1, "lamp-top"); put("Walls", x, y, "lamp-base"); block(x + 0.35, y + 0.4, 0.35, 0.4); lamps.push([x + 0.5, y - 0.5]); };
for (const [x, y] of [[13, 21], [22, 21], [13, 26], [22, 26], [9, 33], [26, 33], [11, 41], [24, 40], [9, 14], [30, 17], [43, 15], [31, 31], [39, 31], [31, 40], [39, 40], [30, 48], [38, 49], [45, 39], [14, 52], [20, 55], [5, 63], [15, 63], [25, 62], [40, 62], [46, 63], [-2, 64], [-2, 70], [-2, 75], [7, -9], [12, -20], [17, -16], [26, -18], [33, -21], [13, -28], [28, -32], [53, 34], [53, 40], [58, 33], [60, 41], [78, 34], [102, 40], [127, 34], [152, 40], [166, 37]] as Pt[]) lamp(x, y);
const stored = homes.flatMap((h) => h.stores.map(([k, x, y]) => ({ k, plot: h.n, x, y, w: STORE[k].w, h: STORE[k].h })));
for (const s of stored) { decor.push({ k: STORE[s.k].sprite, x: s.x + s.w / 2, y: s.y + s.h }); block(s.x, s.y, s.w, s.h); }
// ที่ดินผู้เล่น: รั้วรอบผืน เว้นประตู 2 ช่อง + ตู้จดหมาย/ป้ายชื่อ (รั้วล็อกระหว่างระดับเปลี่ยนตามเจ้าของ จึงไม่ลงไฟล์แมพ)
for (const h of homes) {
  const y = h.lane === "S" ? h.y + h.h : h.y;
  for (let x = h.x; x < h.x + h.w; x++) {
    if (Math.abs(x + 0.5 - h.gate) > 1) prop("fence-h", x + 0.5, y, [1, 0.35]);
    prop("fence-h", x + 0.5, h.lane === "S" ? h.y : h.y + h.h, [1, 0.35]);
  }
  for (let k = 0; k < h.h; k++) for (const x of [h.x - 0.1, h.x + h.w + 0.1]) prop("fence-v", x, h.y + k + 0.9, [0.25, 1]);
  if (h.n <= OWNED) for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) put("Walls", h.fx + i, h.fy + j, (i + j * 3 + h.n) % 5 ? "tilled" : "tilled-wet");
  prop("mail", h.gate + 2, h.lane === "S" ? y + 1.25 : y - 0.5, [1.2, 0.3]);
}
// ต้นไม้/พุ่ม: กระจายในหญ้า เลี่ยงถนน น้ำ ล็อต แปลง กำแพง
const clear = (x: number, y: number, m: number) =>
  roadDist(x, y) > m && // นอกชิ้นแมพ = ป่ารอบนอก (อยู่ในภาพอย่างเดียว ไม่ลงไฟล์แมพ)
  AROUND.every(([a, b]) => !wet(Math.round(x + a), Math.round(y + b)) && terrain(Math.round(x + a), Math.round(y + b)) !== "sand") && !built(Math.round(x), Math.round(y)) &&
  (x > 52 ? CLIFFS : [wallTop, ...CLIFFS]).every((f) => { const t = f(Math.floor(x)); return y < t - 0.2 || y > t + 4.8; }) &&
  !decor.some((d) => /^(onsen|mine|sign|rock|bench)/.test(d.k) && Math.abs(d.x - x) < (d.k === "onsen" ? 4.4 : 1.6) && y > d.y - (d.k === "onsen" ? 5 : 1) && y < d.y + 3.2) &&
  !lots.some((l) => !/^home-\d+$/.test(l.name) || l.piece !== "farm-lane-1" ? x > l.x - 1 && x < l.x + l.w + 1 && y > l.y - 1.2 && y < l.y + l.h + 2.4 : false) &&
  !homes.some((h) => x > h.x - 0.7 && x < h.x + h.w + 0.7 && y > h.y - 0.6 && y < h.y + h.h + 2.6) && // ทั้งแปลงต้องโล่งแม้ยังไม่มีเจ้าของ
  !(x > 57 && x < 64 && y > 30 && y < 38) &&
  !(x > 62 && x < 165 && y > 32 && y < 42.5); // ขอบซอยโล่ง เห็นประตูรั้วทุกหลัง
// ดอย: น้ำพุร้อน ปากเหมือง หิน · หาด: ร่ม มะพร้าว เรือ หินเขื่อน
prop("onsen", 20.5, -17.6, [5.8, 2.8]); prop("mine", 30.5, -23.6, [2.4, 0.5]); prop("sign", 8, -8, [0.4, 0.3]); prop("sign", 13, -16.6, [0.4, 0.3]); prop("bench", 27, -29.2, [1.4, 0.4]); prop("bench", 24, -15.4, [1.4, 0.4]);
for (const [x, y] of [[26, -16], [34, -22.6], [26.5, -22.6], [35.5, -9.4], [46, -8.4], [34, -29.4], [47.5, -18], [11, -33], [22, -34], [36, -33.5], [3, -18], [49, -30], [1, -31]] as Pt[]) prop(`rock-${Math.abs(x | 0) % 2}`, x, y, [1.5, 0.6]);
for (const [x, y] of [[-30, 66.5], [-22, 69], [-13, 66]] as Pt[]) prop("parasol", x, y, [0.4, 0.3]);
decor.push({ k: "boat", x: -35, y: 66 }, { k: "boat", x: -18, y: 75.5 }); block(-35.8, 63.4, 1.6, 2.6);
for (let y = 65.7; y <= 77; y += 1.3) prop(`rock-${(y | 0) % 2}`, -4.4, y, [1.5, 0.6]);
for (let y = 70; y <= 78; y += 1.3) prop(`rock-${(y | 0) % 2}`, 50.8, y, [1.5, 0.6]);
const OLD_W = 160; // ความกว้างก่อนขยายย่านบ้าน — คงไว้ให้ต้นไม้ในเมืองและหาดอยู่ที่เดิม
const palms: Pt[] = [];
for (let n = 0; n < 1200; n++) {
  const x = n < 900 ? X0 + rnd(n, 7, 71) * OLD_W : X0 + OLD_W + rnd(n, 7, 71) * (W - OLD_W), y = 54 + rnd(n, 8, 71) * 22;
  if (!AROUND.every(([a, b]) => ["sand", "grass"].includes(terrain(Math.round(x + a), Math.round(y + b)))) || !AROUND.some(([a, b]) => terrain(Math.round(x + a), Math.round(y + b)) === "sand") || y > shore(x) - 3.2 || roadDist(x, y) < 1.2 || (x > -3 && x < 50) || palms.some(([a, b]) => Math.hypot(a - x, b - y) < 3.4) || decor.some((d) => Math.hypot(d.x - x, d.y - y) < 2.6)) continue;
  palms.push([x, y]); prop(`palm-${n % 2}`, x, y, [0.5, 0.4]);
}
const trees: Pt[] = [];
const spread = (n: number, count: number, s: number) => (n < count ? X0 + rnd(n, s, s < 3 ? 61 : 67) * OLD_W : X0 + OLD_W + rnd(n, s, s < 3 ? 61 : 67) * (W - OLD_W));
for (let n = 0; n < 45000; n++) {
  const x = spread(n, 34000, 1), y = Y0 + 1.5 + rnd(n, 2, 61) * (H - 1.5);
  if (!clear(x, y, 1.1) || trees.some(([a, b]) => Math.hypot(a - x, (b - y) * 1.3) < 2.3)) continue;
  trees.push([x, y]); prop(y < -10 + rnd(n, 5, 61) * 6 ? `pine-${n % 2}` : `tree-${n % 3}`, x, y, [0.5, 0.4]);
}
for (let n = 0; n < 3400; n++) {
  const x = spread(n, 2600, 3), y = Y0 + 1.5 + rnd(n, 4, 67) * (H - 1.5);
  if (!clear(x, y, 0.6) || trees.some(([a, b]) => Math.hypot(a - x, b - y) < 1.5)) continue;
  trees.push([x, y]); prop(`bush-${n % 3}`, x, y, [0.8, 0.4]);
}

// ---------- ตัดเป็นชิ้น + หาช่องต่อ ----------
type Zone = { type: string; name: string; x: number; y: number; w: number; h: number; props?: Record<string, string | number> };
const zones = new Map<string, Zone[]>(PIECES.map((p) => [p.name, []]));
const zone = (piece: string, z: Zone) => { const p = PIECES.find((q) => q.name === piece)!; zones.get(piece)!.push({ ...z, x: z.x - p.x, y: z.y - p.y }); };
for (const l of lots) zone(l.piece, { type: "lot", name: l.name, x: l.x, y: l.y, w: l.w, h: l.h });
for (const s of stored) zone("farm-lane-1", { type: "store", name: s.k, x: s.x, y: s.y, w: s.w, h: s.h, props: { plot: String(s.plot) } });
for (const h of homes) BALANCE.land.levels.forEach((_, i) => zone("farm-lane-1", { type: "land", name: `${h.n}-${i + 1}`, ...landRect(h, i), props: { plot: String(h.n), tier: i + 1 } }));
for (const h of homes) zone("farm-lane-1", { type: "plot", name: String(h.n), x: h.fx, y: h.fy, w: 4, h: 4 }); // แปลงเริ่มต้น 16 ช่อง (docs/game-design/16)
zone("town-plaza", { type: "spawn", name: "start", x: 18, y: 39.5, w: 0, h: 0 });
for (const [name, x, level] of [["ตีนสะพานตะวันตก", BX0 - 2, 0], ["หัวสะพานตะวันตก", BX0 - 1, 1], ["หัวสะพานตะวันออก", BX1 + 1, 1], ["ตีนสะพานตะวันออก", BX1 + 2, 0]] as const)
  zone("town-plaza", { type: "level", name, x, y: BY, w: 1, h: 2, props: { level } });
const houses: Rect[] = lots.filter(kindAt);
const free = (x: number, y: number) => ![...solid, ...houses].some((r) => r.x < x + 1 && r.x + r.w > x && r.y < y + 1 && r.y + r.h > y);
for (const b of [0, 17, 56]) {
  const [up, down] = [PIECES.find((p) => p.x === 0 && p.y + p.h === b)!, PIECES.find((p) => p.x === 0 && p.y === b)!];
  for (let x = 1, n = 1; x <= 52 - 5; x++)
    if ([0, 1, 2, 3].every((k) => free(x + k, b - 1) && free(x + k, b))) {
      zone(up.name, { type: "edge", name: `S${n}`, x, y: b - 1, w: 4, h: 1 }); zone(down.name, { type: "edge", name: `N${n++}`, x, y: b, w: 4, h: 1 }); x += 3;
    }
}
zone("town-plaza", { type: "edge", name: "E1", x: 51, y: 35, w: 1, h: 4 }); zone("farm-lane-1", { type: "edge", name: "W1", x: 52, y: 35, w: 1, h: 4 });
zone("town-plaza", { type: "edge", name: "W1", x: 0, y: 41, w: 1, h: 4 });
zone("town-docks", { type: "edge", name: "W1", x: 0, y: 60, w: 1, h: 4 }); zone("beach", { type: "edge", name: "E1", x: -1, y: 60, w: 1, h: 4 });
for (const r of [[51, 35], [52, 35], [0, 41], [0, 60], [-1, 60]]) for (let k = 0; k < 4; k++) if (!free(r[0]!, r[1]! + k)) throw new Error(`ช่องต่อข้างที่ (${r[0]},${r[1]! + k}) มีของขวาง`);

const propList = (o: Record<string, string | number | boolean>) => Object.entries(o).map(([name, value]) => ({ name, type: typeof value === "string" ? "string" : typeof value === "boolean" ? "bool" : "int", value }));
const q = (v: number) => Math.round(v * T * 100) / 100;
function tmj(w: number, h: number, tileLayers: [string, number[]][], objLayers: [string, Zone[]][]) {
  let oid = 1, lid = 1;
  const ls = [
    ...tileLayers.map(([name, d]) => ({ id: lid++, name, type: "tilelayer", width: w, height: h, x: 0, y: 0, opacity: 1, visible: name !== "Snow", ...(name === "Snow" ? { properties: propList({ season: "winter" }) } : {}), data: d.map((v) => v + 1) })),
    ...objLayers.map(([name, zs]) => ({
      id: lid++, name, type: "objectgroup", x: 0, y: 0, opacity: 1, visible: !name.startsWith("Collision"),
      objects: zs.map((z) => ({ id: oid++, name: z.name, type: z.type, x: q(z.x), y: q(z.y), width: q(z.w), height: q(z.h), rotation: 0, visible: true, ...(z.w || z.h ? {} : { point: true }), ...(z.props ? { properties: propList(z.props) } : {}) })),
    })),
  ];
  return { type: "map", version: "1.10", tiledversion: "1.11.0", orientation: "orthogonal", renderorder: "right-down", width: w, height: h, tilewidth: T, tileheight: T, infinite: false, nextlayerid: lid, nextobjectid: oid, tilesets: [{ firstgid: 1, source: "../tiles/ground.tsj" }], properties: propList({ devOnly: true, draft: true }), layers: ls };
}
// กองหิมะ (ฤดูหนาว): เกาะตามขอบถนน/ลาน + กองเล็ก ๆ ประปราย · ทางเดินกลาง หน้าประตู และริมน้ำโล่งเสมอ
const smooth = (x: number, y: number, s: number) => { const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, m = (p: number, q: number, t: number) => p + (q - p) * t * t * (3 - 2 * t); return m(m(rnd(a, b, s), rnd(a + 1, b, s), u), m(rnd(a, b + 1, s), rnd(a + 1, b + 1, s), u), v); };
const doorsAt = lots.filter(kindAt).map((l) => [doorX(l), l.y + l.h] as Pt);
const edgeGap = grid((i, j) => { for (let r = 1; r <= 3; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (Math.max(Math.abs(a), Math.abs(b)) === r && land(i + a, j + b) === "grass") return r; return 4; });
const drift = grid((i, j) => {
  if (land(i, j) !== "path" || AROUND.some(([a, b]) => wet(i + a, j + b)) || doorsAt.some(([x, y]) => Math.abs(i - x) < 1.6 && j > y - 1 && j < y + 2.6)) return false;
  if (roads.some((r) => near(r.pts, i, j) < Math.max(0.8, r.w - 0.45))) return false; // แนวเดินของทุกถนนโล่งเสมอ ไม่งั้นมองไม่เห็นทางไปบ้านคนอื่น
  const n = smooth(i / 2.6, j / 2.6, 301), gap = edgeGap(i, j);
  return gap === 1 ? n > 0.4 : gap === 2 ? n > 0.66 : n > 0.8 && rnd(i, j, 302) > 0.35;
});
for (let y = Y0; y < Y1; y++)
  for (let x = X0; x < X1; x++) {
    const cs = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]] as Pt[];
    if (cs.some(([i, j]) => drift(i, j))) put("Snow", x, y, `snow-${cs.map(([i, j]) => (drift(i, j) || (land(i, j) === "grass" && !wet(i, j)) ? 1 : 0)).join("")}`);
  }

const save = (f: string, o: unknown) => writeFileSync(`${MAPS}/${f}`, JSON.stringify(o) + "\n");
const clip = (rs: Rect[], p: Rect): Zone[] => rs.flatMap((r) => {
  const x = Math.max(r.x, p.x), y = Math.max(r.y, p.y), x2 = Math.min(r.x + r.w, p.x + p.w), y2 = Math.min(r.y + r.h, p.y + p.h);
  return x2 - x > 0.01 && y2 - y > 0.01 ? [{ type: "", name: "", x: x - p.x, y: y - p.y, w: x2 - x, h: y2 - y }] : [];
});
for (const p of PIECES) {
  const inside = (x: number, y: number) => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h;
  const cut = (a: number[]) => Array.from({ length: p.w * p.h }, (_, i) => a[at((i % p.w) + p.x, Math.floor(i / p.w) + p.y)]!);
  save(`${p.name}.tmj`, tmj(p.w, p.h, LAYERS.map((l) => [l, cut(layers[l])]), [
    ["Collision", clip(solid, p)], ...(p.name === "town-plaza" ? [["Collision@1", clip(solid1, p)] as [string, Zone[]]] : []),
    ["LightSources", lamps.filter(([x, y]) => inside(x, y)).map(([x, y]) => ({ type: "lamp", name: "", x: x - p.x, y: y - p.y, w: 0, h: 0 }))],
    ["Props", decor.filter((d) => inside(d.x, d.y - 0.01)).map((d) => ({ type: "prop", name: d.k, x: d.x - p.x, y: d.y - p.y, w: 0, h: 0 }))],
    ["Zones", zones.get(p.name)!],
  ]));
}
save("town.world", { type: "world", onlyShowAdjacentMaps: false, maps: PIECES.map((p) => ({ fileName: `${p.name}.tmj`, x: p.x * T, y: p.y * T })) });

// ห้องข้างในเปล่า ๆ ขนาดตามมติ (docs/core/14) — ให้เดินเข้าออกได้ก่อน
const ROOM: Record<string, [number, number]> = { "seed-shop": [12, 8], blacksmith: [10, 8], carpenter: [12, 8], "livestock-shop": [12, 8], "pet-fashion-shop": [10, 8], "town-hall": [16, 10], "police-station": [14, 9], "npc-home-mint": [10, 7] };
for (const [k, b] of Object.entries(data.buildings!)) {
  if (!b.room) continue;
  const size = ROOM[k]; if (!size) throw new Error(`ไม่มีขนาดห้องของ ${k}`);
  const [w, h] = size, mid = Math.floor(w / 2);
  save(`${b.room}.tmj`, tmj(w, h, [["Ground", Array(w * h).fill(id("dirt-0"))]], [
    ["Collision", [{ type: "", name: "", x: 0, y: 0, w, h: 1 }]],
    ["Zones", [{ type: "spawn", name: "entry", x: mid + 0.5, y: h - 1.2, w: 0, h: 0 }, { type: "door", name: "ออก", x: mid, y: h - 0.4, w: 1, h: 0.4, props: { targetMap: "@outside", targetSpawn: "-" } }]],
  ]));
}

// ---------- ภาพ ----------
const TH: Record<string, string> = { "seed-shop": "ร้านเมล็ด", blacksmith: "ช่างเหล็ก", carpenter: "ช่างไม้", "livestock-shop": "ร้านปศุสัตว์", "pet-fashion-shop": "สัตว์เลี้ยง & แฟชั่น", "town-hall": "ศาลากลาง", "police-station": "ตำรวจ", "food-stall": "ข้าวแกงเมย์", "npc-home-mint": "บ้านมิ้นท์" };
const EMPTY: Record<string, string> = { clinic: "(คลินิก)", museum: "(พิพิธภัณฑ์)", tailor: "(ร้านตัดเสื้อ)", "stall-1": "(แผงเช่า)", "stall-2": "", auction: "(จำนำ/ประมูล)", "home-2": "(บ้าน NPC)", "home-3": "(บ้าน NPC)", bait: "(อุปกรณ์น้ำ)", "black-market": "(ตลาดมืด)" };
type Label = { text: string; x: number; y: number; size?: number; color?: string };
const labels: Label[] = [
  { text: "ดอย", x: 20, y: -33.5, size: 34, color: "#ffe9a8" }, { text: "จุดชมวิว", x: 27, y: -32.2 }, { text: "น้ำพุร้อน", x: 20.5, y: -22.6, size: 24, color: "#ffe9a8" }, { text: "(ปากเหมือง)", x: 30.5, y: -26.6 }, { text: "ชายหาด", x: -21, y: 64.5, size: 34, color: "#ffe9a8" }, { text: "ทะเล", x: 25, y: 77.5, size: 30, color: "#ffe9a8" }, { text: "↑ ขึ้นดอย", x: 9, y: 1.4 }, { text: "← ทำเลทอง", x: 3, y: 43.2 }, { text: "จัตุรัสกลาง", x: 18, y: 40.6 }, { text: "ลอดใต้สะพานได้", x: 35.5, y: 39.2 },
  { text: "ท่าเรือ", x: 15.5, y: 67.5 }, { text: "ย่านบ้านผู้เล่น (ซอย 1)", x: 58.5, y: 28.6, size: 26, color: "#ffe9a8" }, { text: "กระดานแผนที่ย่าน", x: 61.6, y: 31.2 },
];
const tint = (s: Rgba, c: [number, number, number]): Rgba => { const o = { ...s, data: new Uint8ClampedArray(s.data) as unknown as Rgba["data"] }; for (let i = 0; i < o.data.length; i += 4) if (i / 4 / s.w < s.h * 0.56) for (let k = 0; k < 3; k++) o.data[i + k] = Math.min(255, o.data[i + k]! * c[k]!); return o; };
let noArt = false;
const ROOF: [number, number, number][] = [[1.35, 0.72, 0.66], [0.72, 0.95, 1.35], [0.8, 1.2, 0.8], [1.15, 0.85, 1.3]];
async function render(ts: TileInfo[], pr: Record<string, Rgba>, variant: 0 | 1 | 2 | 3) { // 0 กลางวัน · 1 หิมะ · 2 กลางคืน · 3 กลางคืน + หิมะ
  const snow = variant === 1 || variant === 3;
  const img = blank(W * T, H * T), OX = -X0 * T, OY = -Y0 * T;
  const layer = (l: Layer) => layers[l].forEach((v, i) => { if (v >= 0) blit(img, ts[v]!.img, (i % W) * T, Math.floor(i / W) * T); });
  for (const l of ["Ground", "Water", "Snow", "Walls", "Bridge"] as const) if (l !== "Snow" || snow) layer(l);
  const sprites: { y: number; draw: () => void }[] = [];
  const load = async (s: string) => (existsSync(`public/game/sprites/buildings/${s}.png`) ? readImage(`public/game/sprites/buildings/${s}.png`) : null);
  const single = await load("npc-home-single");
  for (const l of lots) {
    const k = kindAt(l), b = k ? data.buildings![k]! : null, farm = l.piece === "farm-lane-1", n = farm ? Number(l.name.slice(5)) : 0;
    const bottom = (l.y + l.h) * T;
    if (b || (farm && n <= OWNED)) {
      const w = (b?.size[0] ?? 5) * T, x = (l.x + Math.floor((l.w - w / T) / 2)) * T, own = await load(b ? b.sprite : "player-house");
      const s = own ?? (single && snow ? single : single && tint(single, b ? (k === "seed-shop" ? ROOF[2]! : [1.2, 1, 0.8]) : ROOF[n - 1]!)); // ยังไม่มีภาพ = ยืมบ้านเดี่ยวย้อมสี
      if (!s) { noArt = true; sprites.push({ y: bottom, draw: () => { for (let j = bottom - 4 * T; j < bottom; j++) for (let i = x; i < x + w; i++) img.data.set(j < bottom - 1.5 * T ? [150, 84, 66, 255] : [206, 184, 150, 255], ((j + OY) * img.w + i + OX) * 4); } }); labels.push({ text: b ? TH[k!]! : `บ้านผู้เล่น ${n}`, x: (x + w / 2) / T, y: l.y + l.h - 4.2 }); continue; }
      const fw = own ? w : 160;
      sprites.push({ y: bottom, draw: () => blit(img, s, OX + x + (w - fw) / 2, OY + bottom - s.h, variant * fw, 0, fw, s.h) });
      labels.push({ text: b ? TH[k!]! : `บ้านผู้เล่น ${n}`, x: (x + w / 2) / T, y: l.y + l.h - (own?.h ?? 160) / T - 0.15, size: b ? 20 : 22, color: b ? "#fff" : "#ffe9a8" });
    } else if (farm) labels.push({ text: `แปลงว่าง ${n}`, x: homes[n - 1]!.fx + 2, y: homes[n - 1]!.fy + 2, size: 20, color: "#d9e8c8" });
    else if (EMPTY[l.name]) labels.push({ text: EMPTY[l.name]!, x: l.x + l.w / 2 + (l.name === "stall-1" ? 1.5 : 0), y: l.y + l.h / 2 + (l.name === "stall-1" ? -1.6 : 0.3), size: 18, color: "#e8e0cc" });
  }
  for (const { sprite } of Object.values(STORE)) { const s = await load(sprite); if (!s) continue; const o = blank(s.w / 4, s.h); blit(o, s, 0, 0, variant * o.w, 0, o.w, o.h); pr[sprite] = o; }
  for (const d of decor) { if (snow && d.k === "parasol") continue; const s = pr[d.k]!; sprites.push({ y: d.y * T, draw: () => blit(img, s, OX + Math.round(d.x * T - s.w / 2), OY + Math.round(d.y * T - s.h)) }); }
  // ตัวอย่างที่ดินตามระดับ: ส่วนที่ยังไม่เปิด = ป่ารก + รั้วกั้น + ป้ายราคา (ในเกม client วาดตามระดับของเจ้าของ)
  const coop = await load("coop"), cow = await load("barn");
  for (const h of homes) {
    const lv = h.n <= OWNED ? SHOW_LEVEL[h.n - 1]! : 1, at = (x: number, y: number) => BALANCE.land.levels.findIndex((_, i) => { const r = landRect(h, i); return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h; });
    const open = (x: number, y: number) => { const i = at(x, y); return i < 0 ? -1 : i < lv ? 1 : 0; };
    BALANCE.land.levels.forEach((l, i) => {
      const r = landRect(h, i);
      const own = (s: Rgba | null, x: number, y: number) => { if (s) sprites.push({ y: y * T, draw: () => blit(img, s, OX + x * T - s.w / 8, OY + y * T - s.h, (variant * s.w) / 4, 0, s.w / 4, s.h) }); };
      if (i < lv) {
        if (i === 1) own(coop, r.x + 3, r.y + 5);
        if (i === 3) own(cow, r.x + 4, r.y + 7);
        if (i === 2) for (let y = 1; y < 8; y++) for (let x = 1; x < 5; x++) blit(img, ts.find((t) => t.name === ((x * 3 + y * 5) % 7 ? "tilled" : "tilled-wet"))!.img, OX + (r.x + x) * T, OY + (r.y + y) * T);
        return;
      }
      for (let y = r.y * T; y < (r.y + r.h) * T; y++) for (let x = r.x * T; x < (r.x + r.w) * T; x++) { const o = ((y + OY) * img.w + x + OX) * 4; for (let k = 0; k < 3; k++) img.data[o + k] = img.data[o + k]! * (snow ? 0.86 : 0.72); }
      for (let k = 0; k < 6; k++) { const s = pr[k < 4 ? `tree-${k % 3}` : `bush-${k % 3}`]!, x = r.x + 1 + ((k % 3) + rnd(h.n * 9 + i, k, 81) * 0.7) * ((r.w - 1.6) / 3), y = r.y + 2.4 + (k % 2) * (r.h / 2.3) + rnd(h.n * 9 + i, k, 82) * 1.6; sprites.push({ y: y * T, draw: () => blit(img, s, OX + Math.round(x * T - s.w / 2), OY + Math.round(y * T - s.h)) }); }
      if (h.n <= OWNED) labels.push({ text: `🔒 ระดับ ${i + 1}`, x: r.x + r.w / 2, y: r.y + r.h / 2 - 0.2, size: 24, color: "#ffd34d" }, { text: l.price.toLocaleString("en-US"), x: r.x + r.w / 2, y: r.y + r.h / 2 + 0.8, size: 22, color: "#fff" });
    });
    const fence = (k: string, x: number, y: number) => { const s = pr[k]!; sprites.push({ y: y * T, draw: () => blit(img, s, OX + Math.round(x * T - s.w / 2), OY + Math.round(y * T - s.h)) }); };
    for (let y = h.y; y < h.y + h.h; y++) for (let x = h.x; x < h.x + h.w; x++) {
      const a = open(x + 0.5, y + 0.5), up = open(x + 0.5, y - 0.5), left = open(x - 0.5, y + 0.5);
      if (up >= 0 && up !== a) fence("fence-h", x + 0.5, y + 0.05);
      if (left >= 0 && left !== a) fence("fence-v", x, y + 0.95);
    }
  }
  for (const h of homes.slice(0, OWNED)) { // ผักตัวอย่างในแปลง
    const s = await readImage(`public/game/sprites/crops/${["cabbage", "tomato", "pumpkin", "corn"][h.n - 1]}-stages.png`).catch(() => null);
    if (s) for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) sprites.push({ y: (h.fy + j + 1) * T, draw: () => blit(img, s, OX + (h.fx + i) * T, OY + (h.fy + j + 1) * T - s.h, Math.min(3, 1 + ((i + j) % 3)) * T, 0, T, s.h) });
  }
  sprites.sort((a, b) => a.y - b.y).forEach((s) => s.draw());
  layer("Above");
  return img;
}
const ROUTE: Pt[] = curve([[18, 38.5], [24, 37.2], [28, 36], [35, 36], [43, 36], [48, 37], [56, 37]]);
const toHome: Pt[][] = [curve([[56, 37], [66, 37.2], [71.5, 37.2], [71.5, 33.6]]), curve([[56, 37], [66, 37.2], [71.5, 37.2], [71.5, 40.6]])];
async function out(file: string, img: Rgba, ls: Label[], extra = "", scale = 1) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${img.w}" height="${img.h}"><g transform="translate(${-X0 * T} ${-Y0 * T})">${extra}${ls.map((l) => `<text x="${l.x * T}" y="${l.y * T}" font-family="Thonburi, Noto Sans Thai, sans-serif" font-size="${l.size ?? 20}" font-weight="700" text-anchor="middle" fill="${l.color ?? "#fff"}" stroke="#1b1420" stroke-width="5" paint-order="stroke">${l.text.replace(/&/g, "&amp;")}</text>`).join("")}</g></svg>`;
  const png = await sharp(Buffer.from(img.data), { raw: { width: img.w, height: img.h, channels: 4 } }).composite(ls.length || extra ? [{ input: Buffer.from(svg) }] : []).png().toBuffer();
  await (scale === 1 ? sharp(png) : sharp(png).resize(Math.round(img.w * scale))).png().toFile(`${INBOX}/${file}`);
}
/** หิมะเกาะด้านบนของภาพชั่วคราว (ต้นไม้ ม้านั่ง ป้าย ฯลฯ) จนกว่าภาพจริงจะมา */
function frost(pr: Record<string, Rgba>) {
  const SNOW = palW.snow!;
  for (const [k, s] of Object.entries(pr)) {
    const leafy = /^(tree|pine|palm|flowers)/.test(k), deep = leafy ? 7 : 3;
    const solid = (x: number, y: number) => y >= 0 && s.data[(y * s.w + x) * 4 + 3]! > 127;
    const src = { ...s, data: s.data.slice() };
    for (let x = 0; x < s.w; x++) {
      let run = 99;
      for (let y = 0; y < s.h * (leafy ? 0.8 : 0.9); y++) {
        if (!solid(x, y)) { run = 0; continue; }
        run++;
        const clump = leafy && smooth(x / 5, y / 4, 311) > 0.66 && y < s.h * 0.6;
        if (run <= deep * (0.5 + smooth(x / 4, 0, 312)) || clump) src.data.set([...SNOW[run <= 1 ? 4 : clump ? 2 : 3]!, 255], (y * s.w + x) * 4);
      }
    }
    if (k !== "onsen" && k !== "fountain" && k !== "mine") pr[k] = src;
  }
  return pr;
}
/** ใช้ภาพจริงจาก #164 แทนพุ่มไม้/หินชั่วคราว (row = แถวฤดู) */
async function withNature(pr: Record<string, Rgba>, row: number) {
  const pick = async (f: string, cell: number, i: number) => { const s = await readImage(`public/game/sprites/nature/${f}.png`), o = blank(cell, cell); blit(o, s, 0, 0, i * cell, 0, cell, cell); return o; };
  for (let k = 0; k < 3; k++) pr[`bush-${k}`] = await pick("bush-small", 32, row * 3 + k);
  for (let k = 0; k < 2; k++) pr[`rock-${k}`] = await pick("boulder", 64, k);
  return pr;
}
const propsS = await withNature(makeProps(pal), 0);
const day = await render(tiles, propsS, 0);
const named = [...labels];
await out("town-draft.png", day, named);
const line = (p: Pt[]) => `<polyline points="${p.map(([x, y]) => `${x * T},${y * T}`).join(" ")}" fill="none" stroke="#1b1420" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/><polyline points="${p.map(([x, y]) => `${x * T},${y * T}`).join(" ")}" fill="none" stroke="#ffd34d" stroke-width="9" stroke-linecap="round" stroke-dasharray="2 22"/>`;
const pin = (n: number, x: number, y: number) => `<circle cx="${x * T}" cy="${y * T}" r="26" fill="#d8443c" stroke="#fff" stroke-width="5"/><text x="${x * T}" y="${y * T + 11}" font-family="Thonburi, sans-serif" font-size="32" font-weight="700" text-anchor="middle" fill="#fff">${n}</text>`;
await out("town-draft-route.png", day, named, [ROUTE, ...toHome].map(line).join("") + pin(1, 18, 38.5) + pin(2, 35.5, 36) + pin(3, 56, 37) + pin(4, 71.5, 33) + pin(4, 71.5, 41.4));
const glow = lamps.map(([x, y]) => [(x - X0) * T, (y - Y0) * T] as [number, number]);
await out("town-draft-evening.png", lit(day, EVENING, 0.25, glow), []);
await out("town-draft-night.png", lit(await render(tiles, propsS, 2), NIGHT, 0.85, glow), []);
const propsW = await withNature(frost(makeProps(palW)), 3);
await out("town-draft-winter.png", await render(winter, propsW, 1), []);
await out("town-draft-winter-night.png", lit(await render(winter, propsW, 3), NIGHT, 0.4, glow), []);
console.log(`แมพ: ${PIECES.map((p) => `${p.name} ${p.w}×${p.h}`).join(" · ")} · town.world`);
console.log(`ภาพ: ${INBOX}/town-draft.png (มีชื่ออาคาร) · -route (ทางไปบ้านผู้เล่น) · -evening · -night · -winter · -winter-night`);
if (noArt) console.log("⚠️ ยังไม่มีภาพอาคารในเครื่อง ใช้กล่องแทน — โหลดด้วย pnpm art:sweep buildings-town-mvp");
