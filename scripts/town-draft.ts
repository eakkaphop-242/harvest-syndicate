/**
 * pnpm town:draft — ร่างแมพ Master Map V2 (โฉมสมบูรณ์ตรง Master Map Concept: หมู่บ้านทะเลสาบ 8 แปลง + เหมืองซ้ายบน + ท่าเรือหาดทรายเปิด + Ranch Hub)
 *   → public/game/maps/{mountain,town-civic,town-plaza,beach,town-docks,farm-lane-1}.tmj + town.world + interior-*.tmj
 *   → art/inbox/town-draft.png · -night · -winter · -winter-night
 *   → docs/assets/town/{map,night,winter,winter-night}.jpg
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
const DAY_ONLY = process.argv.includes("--day-only");
const json = JSON.parse(readFileSync("art/ground.json", "utf8"));
const pal = parseGround(json), palW = parseGround(json, "winter");
const tiles = buildTileset(pal), winter = buildTileset(palW);
const idOf = new Map(tiles.map((t, i) => [t.name, i]));
const id = (n: string) => { const i = idOf.get(n); if (i === undefined) throw new Error(`ไม่มีช่อง ${n}`); return i; };
const data = JSON.parse(readFileSync(`${MAPS}/buildings.json`, "utf8")) as BuildingsFile;

type Pt = [number, number];
type Rect = { x: number; y: number; w: number; h: number };
const AROUND = [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => [a, b] as const));
const rnd = (x: number, y: number, s: number) => {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

// ---------- ชิ้นแมพ Master Map V2 (224 × 100 Tiles · 7,168 × 3,200 px) ----------
const X0 = 0, Y0 = 0, X1 = 224, Y1 = 100, W = X1 - X0, H = Y1 - Y0;
const at = (x: number, y: number) => (y - Y0) * W + x - X0;
const PIECES = [
  { name: "mountain",    x: 0,   y: 0,  w: 56,  h: 42 },
  { name: "town-civic",  x: 56,  y: 0,  w: 44,  h: 42 },
  { name: "town-plaza",  x: 44,  y: 42, w: 56,  h: 38 },
  { name: "beach",       x: 0,   y: 42, w: 44,  h: 58 },
  { name: "town-docks",  x: 44,  y: 80, w: 56,  h: 20 },
  { name: "farm-lane-1", x: 100, y: 0,  w: 124, h: 100 },
];
const pieceAt = (x: number, y: number) => PIECES.find((p) => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h);

// ---------- เส้นโค้ง ----------
function curve(p: Pt[]): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] ?? p[i]!, b = p[i]!, c = p[i + 1]!, d = p[i + 2] ?? c;
    for (let k = 0; k < 14; k++) {
      const t = k / 14;
      const f = (q: 0 | 1) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3);
      out.push([f(0), f(1)]);
    }
  }
  return [...out, p.at(-1)!];
}
const near = (pts: Pt[], x: number, y: number) => { let d = 1e9; for (const [a, b] of pts) d = Math.min(d, Math.hypot(a - x, b - y)); return d; };

// ---------- แม่น้ำ น้ำตก หน้าผาไล่ระดับ ชายหาด และทะเลสาบ ----------
// คลองหลักในเมืองอยู่ที่ศูนย์กลาง 79.5 (ตรงกับ bridge-cozy x=35.5) และโค้งธรรมชาติช่วงเหนือ/ใต้สะพาน
const canalX = (y: number) => {
  if (y < 38) return 79.5 + Math.sin(y / 5.2) * 1.4;
  if (y < 55) return 79.5 + Math.sin((y - 38) / 5.5) * 0.6;
  if (y <= 65) return 79.5;
  return 79.5 + Math.sin((y - 65) / 6.0) * 0.75;
};

const step = (t: [number, number][]) => (x: number) => t.find(([to]) => x < to)![1];
// หน้าผาหลังเหมืองซ้ายบนโค้งเป็นโพรงถ้ำ (x=6..36)
const CLIFF_MINE_BACK = (x: number) => (x >= 6 && x <= 36 ? 7 - Math.round(Math.max(0, 1 - Math.pow((x - 21) / 15, 2)) * 3) : 999);
// ยกเลิกแนวหน้าผา + บันไดแนวนอนกลางแมพใต้หอนาฬิกา (y=42) ให้ลานศาลากลางไหลเชื่อมจัตุรัสน้ำพุอย่างเป็นธรรมชาติ
const wallTop = (_x: number) => 999;
const CLIFF_CIVIC_W = (_x: number) => 999;
const CLIFF_CIVIC_E = (_x: number) => 999;
const CLIFF_HIGH = (x: number) => {
  if (x >= 56) return 999;
  if (x < 10) return 15;
  if (x < 34) return 15 + Math.max(0, Math.floor((12 - Math.abs(x - 19)) / 6));
  if (x < 46) return 13;
  return 11;
};
const CLIFF_LOW = (x: number) => {
  if (x >= 53) return 999; // เว้นทางเชื่อม mountain <-> town-civic (X=56, Y=24..27) ให้โล่ง
  if (x < 12) return 33;
  if (x < 28) return 31;
  if (x < 42) return 29;
  return 27;
};
// หน้าผาโค้งเหนือชายหาดฝั่งตะวันตก
const CLIFF_BEACH = (x: number) => (x < 39 ? 62 + Math.round(Math.sin(x / 6) * 1.5 + Math.max(0, (x - 28) * 0.35)) : 999);
// ยกเลิกหน้าผาลอยกลางป่าฝั่งขวาบน ให้เป็นเนินป่าสนธรรมชาติ (ไม่ตัดเส้นเหลี่ยมกลางพื้นหญ้า)
const CLIFF_NE = (_x: number) => 999;

// เขื่อนหินขนาดกะทัดรัดเฉพาะตลิ่งปากอ่าว (ไม่ปูหินเต็มลานท่าเรือ)
const quayY = step([[72, 99], [76, 86], [84, 99], [88, 86], [999, 99]]);
const built = (i: number, j: number) => j >= 85 && j <= quayY(i) && ((i >= 73 && i <= 75) || (i >= 84 && i <= 87));
// ชายฝั่งหาดทรายโค้งธรรมชาติจากตะวันตก → อ่าวท่าเรือ (ท่าไม้ยื่นลงทะเล y>=87) → อ่าวขวา → ป่าสนมุมขวาล่าง
const shore = (i: number) => {
  if (i < 55) return 88.5 + 1.8 * Math.cos((i - 18) / 9);
  if (i <= 72) return 87;
  if (i <= 88) return 89.2;
  if (i < 112) return 89.5 + (i - 88) * 0.45;
  return 99.5;
};

// ลำธารน้ำตกฝั่งตะวันตก: ไหลโค้งลงหน้าผา 2 ชั้น (x=42..45) แล้วรวมเป็นแอ่งน้ำหน้าหอนาฬิกา (y=32..36)
const WEST_FALL_STREAM: Pt[] = [[43.5, 0], [44.2, 12], [43.5, 22], [44.2, 30], [54, 34.5], [68, 35.5], [79.5, 35]];
const westStreamCurve = curve(WEST_FALL_STREAM);
const westStream = (i: number, j: number) => j <= 38 && i >= 40 && i <= 81 && near(westStreamCurve, i, j) <= 1.55;

// ทะเลสาบกลางหมู่บ้านผู้เล่น (`farm-lane-1`: local (52, 52) = world (152, 52)) — ขอบโค้งเว้าธรรมชาติ (ไม่เป็นขั้นบันไดแข็ง)
const LAKE_CX = 152, LAKE_CY = 52;
const lake = (i: number, j: number) => {
  const dx = i - LAKE_CX, dy = j - LAKE_CY;
  const ang = Math.atan2(dy, dx);
  const rx = 9.4 + Math.sin(ang * 3 + 0.5) * 0.75 + Math.cos(ang * 5 - 0.3) * 0.4;
  const ry = 8.4 + Math.cos(ang * 3 - 0.4) * 0.65 + Math.sin(ang * 4 + 0.6) * 0.35;
  return Math.hypot(dx / rx, dy / ry) <= 1;
};

// ยกเลิกผืนสีเขียวเข้มตัดเฉียง (Void Cutoff) ทั้งหมด — ใช้ป่าสนหนาแน่น + โขดหินจริงรอบขอบฉากแทน
const inCanopy = (_i: number, _j: number) => false;

type Water = "canal" | "shallow" | "sea" | null;
function water(i: number, j: number): Water {
  // ทะเลใต้ & ปากอ่าวท่าเรือ: ปากแม่น้ำบานออกเป็นน้ำตื้นโค้งธรรมชาติ (plume) แล้วค่อยไล่ลงทะเลลึก ไม่ตัดเส้นตรง
  if (j >= 80) {
    const estuaryPlume = Math.exp(-((i - 79.5) ** 2) / 42) * 4.2 + Math.sin(i / 4.4) * 1.15;
    if (i >= 54 && i <= 92) {
      const mouthW = j <= 82 ? 1.6 : 1.6 + (j - 82) * 1.15;
      if (j <= 82 && Math.abs(i - 79.5) <= mouthW) return "canal";
      if (j >= 83 && (Math.abs(i - 79.5) <= mouthW || (i >= 73 && i <= 87 && j >= 87))) {
        return j >= 90.8 + estuaryPlume ? "sea" : "shallow";
      }
      if (j >= quayY(i)) return j >= 90.8 + estuaryPlume ? "sea" : "shallow";
    }
    if (i >= 112) return null; // มุมขวาล่างเป็นแนวป่าสนธรรมชาติติดขอบฉาก
    const deepEdge = shore(i) + 2.8 + estuaryPlume * 0.55;
    return j >= deepEdge ? "sea" : j >= shore(i) ? "shallow" : null;
  }
  // ทะเลสาบกลางหมู่บ้าน
  if (i >= 100 && lake(i, j)) return "shallow";
  // น้ำบนภูเขา & ลานราชการ (y <= 43) — ใช้ shallow เพื่อตลิ่งหญ้าธรรมชาติ ไหลต่อเข้าคลองเมืองที่ y=44 แบบไร้รอยขาด
  if (j <= 43) {
    if (j < 42 && westStream(i, j)) return "shallow";
    if (i >= 70 && Math.abs(i - canalX(j)) <= 1.6) return "shallow";
    return null;
  }
  // คลองเมืองผ่านจัตุรัสกลางเมือง (y = 44..79)
  return Math.abs(i - canalX(j)) <= 1.6 ? "canal" : null;
}

const sandy = (i: number, j: number) =>
  !built(i, j) &&
  !AROUND.some(([a, b]) => built(i + a, j + b)) &&
  ((i < 55 && j >= (i < 33 ? 77 : i < 45 ? 81 : 85) + Math.sin(i / 6) * 0.8) ||
   (i >= 85 && i < 107 && j >= shore(i) - 5.2 + Math.sin(i / 4) * 0.7));

// ---------- ล็อตอาคาร (คงชื่อ lot และ piece ตาม buildings.json) ----------
type Lot = Rect & { name: string; piece: string };
const lots: Lot[] = [];
const lot = (name: string, x: number, y: number, w: number, h: number) => {
  const p = pieceAt(x, y);
  if (!p) throw new Error(`lot ${name} (${x},${y}) อยู่นอกชิ้นแมพ`);
  lots.push({ name, x, y, w, h, piece: p.name });
};

// town-civic (56..99, 0..41)
lot("hall", 59, 17, 10, 4);
lot("clinic", 85, 14, 8, 4);
lot("museum", 85, 25, 10, 5);

// town-plaza (44..99, 42..79) — ศูนย์กลางจัตุรัส PC=[64,58] · คลอง X=78..81 · สะพาน BY=60 (เว้นระยะห่างรอบหัวสะพานทั้งซ้ายและขวาโล่งเดินสบาย)
lot("seed", 50, 50, 7, 3);
lot("carpenter", 67, 49, 8, 3);
lot("smith", 46, 57, 8, 3);
lot("food", 55, 63, 3, 2);
lot("pet", 64, 66, 6, 3);
lot("ranch", 46, 68, 8, 4);
lot("stall-1", 55, 67, 3, 2);
lot("stall-2", 59, 68, 3, 2);
lot("auction", 64, 72, 9, 4);
lot("police", 89, 49, 8, 4); // เว้นระยะเดินกว้างจากหัวสะพานฝั่งตะวันออก
lot("home-1", 90, 66, 6, 3); // ขยับพ้นหัวสะพานโค้งให้เดินอ้อมบ้านได้รอบ
lot("home-2", 93, 71, 5, 3);
lot("home-3", 85, 73, 5, 3);

// town-docks (44..99, 80..99)
lot("black-market", 46, 81, 3, 3);
lot("bait", 51, 81, 7, 3);
lot("tailor", 69, 81, 6, 3);

const kindAt = (l: Lot) => data.lots?.[l.piece]?.[l.name] ?? null;
const doorX = (l: Lot) => {
  const k = kindAt(l), b = k ? data.buildings![k]! : null;
  return b ? l.x + Math.floor((l.w - b.size[0]) / 2) + (b.doorTx ?? Math.floor(b.size[0] / 2)) + 0.5 : l.x + l.w / 2;
};

// ---------- ที่ดินผู้เล่น 8 ผืน 360° กอดรอบทะเลสาบ (`farm-lane-1`: x = 100..223, y = 0..99) ----------
type Store = "silo" | "barn" | "shippingBin";
type Home = Rect & { n: number; lane: "S" | "N"; gate: number; hx: number; hy: number; fx: number; fy: number; l1: Rect; levels: Rect[]; stores: [Store, number, number][] };
const STORE: Record<Store, { sprite: string; w: number; h: number }> = {
  silo: { sprite: "silo", w: 2, h: 2 },
  barn: { sprite: "storage-barn", w: 5, h: 3 },
  shippingBin: { sprite: "shipping-bin", w: 2, h: 1 },
};

// 8 บ้านรอบวงแหวน 360° ขยับชิดวงแหวนทะเลสาบมากขึ้น + จัดวางแต่ละหลังไม่ซ้ำกัน (เบรกความสมมาตรแบบ copy-paste)
function makeH(x: number, y: number, w: number, h: number): Rect { return { x, y, w, h }; }
type PlotLayout = { hx: number; hy: number; fx: number; fy: number; barn: [number, number]; silo: [number, number]; bin: [number, number] };
type RadialSpec = { n: number; box: Rect; lane: "S" | "N"; levels: Rect[]; layout: PlotLayout };
const RADIAL_PLOTS: RadialSpec[] = [
  // 1 (11:00 NNW): ขยับใกล้ทะเลสาบ (y=16..34)
  { n: 1, box: makeH(122, 16, 24, 18), lane: "S", levels: [
    makeH(132, 25, 14, 9), makeH(122, 25, 10, 9),
    makeH(122, 16, 6, 9), makeH(128, 16, 6, 9), makeH(134, 16, 6, 9), makeH(140, 16, 6, 9),
  ], layout: { hx: 7, hy: 5, fx: 1, fy: 4, barn: [0, 0], silo: [6, 0], bin: [10, 2] } },
  // 2 (1:00 NNE): บ้านซ้ายล่าง แปลงผักขวา โรงนาขวาบน
  { n: 2, box: makeH(156, 16, 24, 18), lane: "S", levels: [
    makeH(156, 25, 14, 9), makeH(170, 25, 10, 9),
    makeH(156, 16, 6, 9), makeH(162, 16, 6, 9), makeH(168, 16, 6, 9), makeH(174, 16, 6, 9),
  ], layout: { hx: 1, hy: 5, fx: 8, fy: 4, barn: [8, 0], silo: [1, 0], bin: [5, 2] } },
  // 3 (2:30 ENE): บ้านซ้ายบน แปลงผักซ้ายล่าง โรงนาขวาล่าง
  { n: 3, box: makeH(170, 34, 24, 18), lane: "S", levels: [
    makeH(170, 43, 14, 9), makeH(184, 43, 10, 9),
    makeH(170, 34, 6, 9), makeH(176, 34, 6, 9), makeH(182, 34, 6, 9), makeH(188, 34, 6, 9),
  ], layout: { hx: 1, hy: 1, fx: 1, fy: 5, barn: [8, 5], silo: [10, 1], bin: [6, 3] } },
  // 4 (4:00 ESE): บ้านซ้ายบน แปลงผักขวาบน โรงนาขวาล่าง
  { n: 4, box: makeH(170, 56, 24, 18), lane: "N", levels: [
    makeH(170, 56, 14, 9), makeH(184, 56, 10, 9),
    makeH(170, 65, 6, 9), makeH(176, 65, 6, 9), makeH(182, 65, 6, 9), makeH(188, 65, 6, 9),
  ], layout: { hx: 1, hy: 1, fx: 8, fy: 1, barn: [8, 6], silo: [2, 6], bin: [5, 6] } },
  // 5 (5:30 SSE): บ้านกลางบน โรงนาซ้ายล่าง แปลงผักขวาล่าง
  { n: 5, box: makeH(156, 74, 24, 18), lane: "N", levels: [
    makeH(156, 74, 14, 9), makeH(170, 74, 10, 9),
    makeH(156, 83, 6, 9), makeH(162, 83, 6, 9), makeH(168, 83, 6, 9), makeH(174, 83, 6, 9),
  ], layout: { hx: 4, hy: 1, fx: 9, fy: 5, barn: [0, 6], silo: [11, 1], bin: [1, 2] } },
  // 6 (7:00 SSW): บ้านขวาบน แปลงผักซ้ายบน โรงนาซ้ายล่าง
  { n: 6, box: makeH(124, 74, 24, 18), lane: "N", levels: [
    makeH(134, 74, 14, 9), makeH(124, 74, 10, 9),
    makeH(124, 83, 6, 9), makeH(130, 83, 6, 9), makeH(136, 83, 6, 9), makeH(142, 83, 6, 9),
  ], layout: { hx: 8, hy: 1, fx: 1, fy: 1, barn: [1, 6], silo: [9, 6], bin: [6, 6] } },
  // 7 (8:00 WSW): บ้านขวากลาง โรงนาซ้ายบน แปลงผักซ้ายล่าง (ไม่ทับหลังคากัน)
  { n: 7, box: makeH(106, 56, 24, 18), lane: "N", levels: [
    makeH(116, 56, 14, 9), makeH(106, 56, 10, 9),
    makeH(106, 65, 6, 9), makeH(112, 65, 6, 9), makeH(118, 65, 6, 9), makeH(124, 65, 6, 9),
  ], layout: { hx: 8, hy: 4, fx: 1, fy: 4, barn: [1, 0], silo: [9, 0], bin: [6, 2] } },
  // 8 (10:00 WNW): บ้านขวาล่าง โรงนาซ้ายล่าง แปลงผักซ้ายบน
  { n: 8, box: makeH(106, 34, 24, 18), lane: "S", levels: [
    makeH(116, 43, 14, 9), makeH(106, 43, 10, 9),
    makeH(106, 34, 6, 9), makeH(112, 34, 6, 9), makeH(118, 34, 6, 9), makeH(124, 34, 6, 9),
  ], layout: { hx: 8, hy: 5, fx: 1, fy: 0, barn: [0, 5], silo: [10, 0], bin: [6, 2] } },
];
const homes: Home[] = RADIAL_PLOTS.map(({ n, box, lane, levels, layout }) => {
  const l1 = levels[0]!;
  const hx = l1.x + layout.hx;
  const hy = l1.y + layout.hy;
  return {
    n, ...box, lane, l1, levels,
    gate: hx + 2.5,
    hx, hy,
    fx: l1.x + layout.fx,
    fy: l1.y + layout.fy,
    stores: [
      ["barn", l1.x + layout.barn[0], l1.y + layout.barn[1]],
      ["silo", l1.x + layout.silo[0], l1.y + layout.silo[1]],
      ["shippingBin", l1.x + layout.bin[0], l1.y + layout.bin[1]],
    ],
  };
});
const landRect = (h: Home, i: number): Rect => h.levels[i]!;
for (const h of homes) lot(`home-${h.n}`, h.hx, h.hy, 5, 3);
const OWNED = 4;
const SHOW_LEVEL = [1, 1, 1, 1];

// ---------- ถนน (แยก stonePaths ในเมือง vs dirtRoads ทางดินธรรมชาติ) ----------
const PC: Pt = [64, 58];
const FC: Pt = [64, 34];
const GATE: Pt = [104, 55.5];
const stoneRoads: { pts: Pt[]; w: number }[] = [];
const dirtRoads: { pts: Pt[]; w: number }[] = [];
const stoneRoad = (w: number, ...pts: Pt[]) => stoneRoads.push({ pts: curve(pts), w });
const dirtRoad = (w: number, ...pts: Pt[]) => dirtRoads.push({ pts: curve(pts), w });

// แกนกลางเมืองปูหินเชื่อมลานหอนาฬิกาลงสะพานไม้เข้าสู่จัตุรัสน้ำพุอย่างต่อเนื่อง (ไม่ถูกหน้าผาตัดขวางแล้ว)
stoneRoad(1.8, [64, 37], [64, 44], [64, 51]);
stoneRoad(1.7, PC, [71.5, 59.5], [74.5, 60]);

// ทางดินธรรมชาติในเมือง ภูเขา ชายหาด ท่าเรือ และหมู่บ้านทะเลสาบ
dirtRoad(1.7, [75, 60], [85, 60], [92, 56.5], [100, 55.5], GATE); // สะพานโค้ง → ตำรวจ → ทางเข้าหมู่บ้าน
dirtRoad(1.6, [64, 65], [63.5, 73], [63.5, 81], [63.5, 86]); // จัตุรัส → ลานท่าเรือไม้
dirtRoad(1.6, PC, [52, 59], [46, 59.5], [38, 61], [32, 61], [32, 67], [25, 75], [15, 77]); // จัตุรัส → ชายหาด (ตรงกลางบันได x=32)
dirtRoad(1.4, [51, 35], [50, 42], [50, 49], [53, 55]); // ทางป่าตีนดอยเชื่อมจากภูเขาลงจัตุรัสฝั่งตะวันตก
dirtRoad(1.5, [51, 36], [51, 31], [51, 26], [44, 24], [34, 25], [24, 23], [20, 19]); // ขึ้นชั้น 1 ตรงกลางบันได x=51 → น้ำพุร้อน
dirtRoad(1.6, [20, 19], [20, 14], [19.5, 10.5], [14, 10.5], [24, 11], [33, 11]); // ขึ้นชั้น 2 ตรงกลางบันได x=20 → เหมืองแร่
dirtRoad(1.5, [51, 25], [56, 25.5], [64, 25.5], [74, 25], [80, 20], [92, 19.5], [104, 19.5]); // ข้ามแม่น้ำ → ป่าเหนือ
dirtRoad(1.5, [68, 28], [75, 29], [81, 29], [89, 32]); // ลานบน → สะพานตะวันออก Y=28 → พิพิธภัณฑ์
const bank = (side: -1 | 1, y0: number, y1: number): Pt[] => {
  const o: Pt[] = [];
  for (let y = y0; y <= y1; y++) o.push([canalX(y) + side * 3.6, y]);
  return o;
};
dirtRoads.push({ pts: bank(-1, 45, 83), w: 1.15 }, { pts: bank(1, 45, 83), w: 1.15 });
dirtRoad(1.4, [85, 66], [87, 70], [92, 72], [93, 76], [86, 77], [83, 77]); // ซอยบ้าน NPC ห่างสะพานโค้ง
dirtRoad(1.5, [35, 83.5], [44, 83.5], [52, 83.5], [63.5, 84], [75, 83.5]); // เลียบท่าฝั่งซ้าย ↔ ชายหาด
dirtRoad(1.5, [83, 83.5], [92, 83.5], [100, 86]); // เลียบท่าฝั่งขวาเชื่อมถนนเลียบทะเลสาบใต้

// หมู่บ้านทะเลสาบ 360°: ถนนวงแหวนกอดรอบทะเลสาบ (rx=14.2, ry=12.6) + ถนนเชื่อมชายฝั่งใต้ + ถนนเข้า Ranch Hub (ไม่ชนขอบจอ)
dirtRoad(1.85, GATE, [119, 54], [138, 52]);
dirtRoad(1.85, [166, 52], [186, 54], [204, 54]); // จบสวยที่ทางแยกขึ้น Ranch Hub (ไม่วิ่งชนขอบขวา)
// ถนนสายใต้จากวงแหวนทะเลสาบโค้งลงจุดชมวิวริมป่าสนแล้วเชื่อมไปบรรจบชายฝั่งอ่าวขวา & ท่าเรือ
dirtRoad(1.5, [152, 65], [152, 82], [148, 94.5], [128, 94.5], [109, 91.5], [100, 86]);
const ringPts: Pt[] = [];
for (let k = 0; k <= 32; k++) {
  const a = (k / 32) * Math.PI * 2;
  ringPts.push([LAKE_CX + Math.cos(a) * 14.2, LAKE_CY + Math.sin(a) * 12.6]);
}
dirtRoads.push({ pts: ringPts, w: 1.7 });
dirtRoad(1.5, [104, 19.5], [116, 17], [134, 11], [154, 10], [176, 13], [190, 22], [202, 29]); // ทางป่าเหนือโค้งจบที่ลานบ่อน้ำศักดิ์สิทธิ์ + Ranch Hub
dirtRoad(1.5, [204, 32], [204, 45], [204, 54]);
for (const h of homes) {
  const cx = h.hx + 2.5, cy = h.hy + 3.2;
  const ang = Math.atan2(cy - LAKE_CY, cx - LAKE_CX);
  const rx = LAKE_CX + Math.cos(ang) * 14.2, ry = LAKE_CY + Math.sin(ang) * 12.6;
  dirtRoad(1.0, [cx, cy], [cx, h.lane === "S" ? h.l1.y + h.l1.h + 0.5 : h.l1.y - 0.5], [rx, ry]);
}

// ทางเชื่อมประตูร้านในเมือง
for (const l of lots) {
  if (!kindAt(l) || l.piece === "farm-lane-1") continue;
  const a: Pt = [doorX(l), l.y + l.h + 0.6];
  let b: Pt = a, best = 1e9;
  for (const r of [...stoneRoads, ...dirtRoads]) {
    for (const q of r.pts) {
      const d = Math.hypot(q[0] - a[0], (q[1] - a[1]) * (q[1] < a[1] - 0.5 ? 3 : 1));
      if (d < best) { best = d; b = q; }
    }
  }
  dirtRoad(1.0, a, b);
}

// ลานหินทรงกลมแยกชัด: หน้านาฬิกา (FC=[64,28.5]) กับ จัตุรัสน้ำพุ (PC=[64,58]) ไม่พาดทับน้ำตก/สะพาน
const YARDS: [number, number, number][] = [[64, 28.0, 4.4], [56, 53.5, 2.8], [71.5, 53.5, 2.8]];
const stoneDist = (x: number, y: number) => {
  let d = 1e9;
  for (const [a, b, r] of YARDS) d = Math.min(d, Math.hypot(x - a, y - b) - r);
  for (const r of stoneRoads) d = Math.min(d, near(r.pts, x, y) - r.w);
  return Math.min(d, Math.hypot((x - PC[0]) / 1.05, y - PC[1]) - 7.4);
};
const dirtDist = (x: number, y: number) => {
  let d = 1e9;
  for (const r of dirtRoads) d = Math.min(d, near(r.pts, x, y) - r.w);
  const mineYard = Math.hypot((x - 22) / 13, (y - 12.5) / 4.2) - 1;
  const dockDeck = x >= 56 && x <= 71 && y >= 85 && y <= 89 ? -1.5 : 1e9;
  const ranchYard = Math.hypot((x - 207) / 9.5, (y - 28.5) / 5.5) - 1;
  return Math.min(d, mineYard, dockDeck, ranchYard, Math.hypot(x - GATE[0], y - GATE[1]) - 2.8);
};

// ---------- คำนวณ Terrain ที่ผ่าน autotile ALL_PAIRS 100% (รองรับ dirt<->path และ dirt<->sand แล้ว) ----------
const grid = <V,>(f: (i: number, j: number) => V) => {
  const a: V[] = [];
  for (let j = Y0; j <= Y1; j++) for (let i = X0; i <= X1; i++) a.push(f(i, j));
  return (i: number, j: number) => a[(Math.min(Y1, Math.max(Y0, j)) - Y0) * (W + 1) + Math.min(X1, Math.max(X0, i)) - X0]!;
};
const wet = grid(water);
const raw = grid((i, j): Terrain => {
  if (built(i, j)) return "path";
  const sd = stoneDist(i, j) + (rnd(i, j, 5) - 0.5) * 0.35;
  const dd = dirtDist(i, j) + (rnd(i, j, 6) - 0.5) * 0.35;
  if (sd <= 0) return "path";
  if (dd <= 0) return "dirt";
  return sandy(i, j) ? "sand" : "grass";
});
// กันมุมที่ไม่มีคู่ต่อใน ALL_PAIRS:
// - path ห้ามชน sand/shallow/sea (คั่นด้วย grass)
// - dirt ห้ามชน shallow/sea (คั่นด้วย grass หรือ sand)
// - ในแต่ละช่อง 2×2 ห้ามมี >2 ชนิดปนกัน
const land = grid((i, j): Terrain => {
  const t = raw(i, j);
  if (built(i, j)) return "path";
  if (t === "path" && AROUND.some(([a, b]) => raw(i + a, j + b) === "sand" || wet(i + a, j + b) === "shallow" || wet(i + a, j + b) === "sea")) return "grass";
  if (t === "dirt" && AROUND.some(([a, b]) => wet(i + a, j + b) === "shallow" || wet(i + a, j + b) === "sea")) return "grass";
  return t;
});
const terrain = grid((i, j): Terrain => {
  const w = wet(i, j);
  if (w === "sea" || w === "shallow") return w;
  const l = land(i, j);
  if (l === "grass" && AROUND.some(([a, b]) => land(i + a, j + b) === "sand") && AROUND.some(([a, b]) => wet(i + a, j + b) === "shallow")) return "sand";
  return l;
});
const paved = (i: number, j: number) =>
  Math.hypot((i - PC[0]) / 1.08, j - PC[1]) <= 6.0 ||
  Math.hypot((i - 64) / 1.1, j - 28.0) <= 4.0;

// ---------- เลเยอร์ช่อง ----------
const LAYERS = ["Ground", "Water", "Snow", "Walls", "Bridge", "Above"] as const;
type Layer = (typeof LAYERS)[number];
const layers = Object.fromEntries(LAYERS.map((l) => [l, Array(W * H).fill(-1) as number[]])) as Record<Layer, number[]>;
const put = (l: Layer, x: number, y: number, n: string) => { if (x >= X0 && x < X1 && y >= Y0 && y < Y1) layers[l][at(x, y)] = id(n); };
let solid: Rect[] = [];
const block = (x: number, y: number, w: number, h: number) => { solid.push({ x, y, w, h }); };
const corner4 = (x: number, y: number, f: (i: number, j: number) => boolean) => [f(x, y), f(x + 1, y), f(x + 1, y + 1), f(x, y + 1)].map((v) => (v ? 0 : 1)).join("");

const misfit: string[] = [];
for (let y = Y0; y < Y1; y++) {
  for (let x = X0; x < X1; x++) {
    const cs = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]] as Pt[];
    const wets = cs.map(([i, j]) => wet(i, j)), n = Math.floor(rnd(x, y, 1) * 1000);
    const canal = y >= 43 && y <= 82 && x >= 74 && x <= 85 && wets.some((v) => v === "canal");
    const stone = !canal && wets.some(Boolean) && cs.some(([i, j]) => !wet(i, j) && built(i, j));
    let g = cs.map(([i, j]) => {
      if (canal) return land(i, j);
      const w = wet(i, j);
      if (w === "canal") return "shallow";
      return terrain(i, j);
    }) as Terrain[];
    if (stone) g = ["path", "path", "path", "path"];
    if (g.includes("path") && (g.includes("shallow") || g.includes("sea"))) {
      g = g.map((t) => (t === "path" || t === "sea" ? "sand" : t));
    }
    if (g.includes("sea") && (g.includes("grass") || g.includes("sand") || g.includes("path") || g.includes("dirt"))) {
      g = g.map((t) => (t === "sea" ? "shallow" : t));
    }
    if (new Set(g).size > 2) {
      if (g.includes("grass") && g.includes("path") && g.includes("dirt")) g = g.map((t) => (t === "dirt" ? "path" : t));
      else if (g.includes("grass") && g.includes("sand") && (g.includes("path") || g.includes("dirt"))) g = g.map((t) => (t === "dirt" || t === "path" ? "sand" : t));
      else if (g.includes("sand") && g.includes("shallow")) g = g.map((t) => (t === "sand" || t === "shallow" ? t : "shallow"));
      else {
        const lead = g.find((t) => t === "grass" || t === "sand" || t === "shallow" || t === "sea") ?? g[0]!;
        g = [lead, lead, lead, lead];
      }
    }
    try {
      layers.Ground[at(x, y)] = resolveCell(tiles, g as [Terrain, Terrain, Terrain, Terrain], n);
    } catch {
      misfit.push(`${x},${y}:${g.join("/")}`);
      const lead = g.find((t) => t === "grass" || t === "sand" || t === "shallow" || t === "sea") ?? g[0]!;
      layers.Ground[at(x, y)] = resolveCell(tiles, [lead, lead, lead, lead], n);
    }
    const c = wets.map((v) => (v ? 0 : 1)).join(""), p = corner4(x, y, paved);
    if (canal) put("Water", x, y, `canal-${c}`);
    else if (stone) put("Water", x, y, `quay-${c}`);
    else if (p !== "1111") put("Water", x, y, `plaza-${p}`);
    const cp = corner4(x, y, (i, j) => !inCanopy(i, j));
    if (cp !== "0000") put("Above", x, y, `canopy-${cp}`);
    if (cp === "1111") block(x, y, 1, 1); // ภายในผืนป่าทึบขอบฉากเดินเข้าไม่ได้
  }
}
if (misfit.length) console.log(`⚠️ ช่องปรับอัตโนมัติ ${misfit.length}: ${misfit.slice(0, 6).join(" · ")}`);

const holes: Rect[] = [];
const minus = (r: Rect, h: Rect): Rect[] => {
  const x1 = Math.max(r.x, h.x), y1 = Math.max(r.y, h.y), x2 = Math.min(r.x + r.w, h.x + h.w), y2 = Math.min(r.y + r.h, h.y + h.h);
  if (x1 >= x2 || y1 >= y2) return [r];
  return [
    { x: r.x, y: r.y, w: r.w, h: y1 - r.y },
    { x: r.x, y: y2, w: r.w, h: r.y + r.h - y2 },
    { x: r.x, y: y1, w: x1 - r.x, h: y2 - y1 },
    { x: x2, y: y1, w: r.x + r.w - x2, h: y2 - y1 },
  ].filter((q) => q.w > 0.001 && q.h > 0.001);
};

// ---------- หน้าผา, กำแพงลานบน, บันได, น้ำตก ----------
function terrace(kind: "wall" | "cliff", topAt: (x: number) => number, stairs: [number, number][], falls: [number, number][], fallName: string, xStart = X0, xEnd = X1) {
  for (let x = xStart; x < xEnd; x++) {
    const t = topAt(x);
    if (t > 900) continue;
    const prev = topAt(x - 1), next = topAt(x + 1);
    const l = prev > 900 || prev < t, r = next > 900 || next < t;
    const stair = stairs.find(([a, b]) => x >= a && x <= b);
    const inFall = falls.some(([a, b]) => x >= a && x < b);
    ["top", "body", "base"].forEach((row, k) => {
      if (inFall) put("Walls", x, t + k, `${fallName}-${["top", "body", "foam"][k]}`);
      else if (stair) put("Walls", x, t + k, `stairs-${row}-${x === stair[0] ? "l" : x === stair[1] ? "r" : "m"}`);
      else put("Walls", x, t + k, `${kind}-${row}-${l ? "l" : r ? "r" : "m"}`);
    });
    if (l) put("Walls", x, t - 1, `${kind}-edge-w`);
    if (r) put("Walls", x, t - 1, `${kind}-edge-e`);
    if (!stair) block(x, t + 0.3, 1, 2.4);
  }
  for (const st of stairs) {
    const t = topAt(st[0]);
    if (t > 900) continue;
    block(st[0], t + 0.3, 0.2, 2.4);
    block(st[1] + 0.8, t + 0.3, 0.2, 2.4);
  }
}

terrace("wall", wallTop, [[61, 66]], [], "canalfall", 58, 71);
terrace("cliff", CLIFF_CIVIC_W, [[47, 52]], [], "waterfall", 44, 58);
terrace("cliff", CLIFF_CIVIC_E, [], [[78, 82]], "canalfall", 71, 85);
terrace("cliff", CLIFF_MINE_BACK, [], [], "waterfall", 5, 38);
terrace("cliff", CLIFF_LOW, [[49, 52]], [[42, 46]], "waterfall", 0, 53);
terrace("cliff", CLIFF_HIGH, [[18, 21]], [[42, 46]], "waterfall", 0, 56);
terrace("cliff", CLIFF_BEACH, [[30, 33]], [], "waterfall", 0, 40);
terrace("cliff", CLIFF_NE, [], [], "waterfall", 104, 221);
block(0, 0, 56, 5.2); // ขอบป่าทึบด้านบนสุดโซนเหมือง/ภูเขา

// ---------- สะพานไม้ข้ามน้ำ (Y=19 และ Y=28 เว้นระยะพ้นน้ำตก cliff y=42) ----------
for (const FY of [19, 28]) {
  const cx = Math.round(canalX(FY) - 0.5);
  const x0 = cx - 2, x1 = cx + 3;
  for (let x = x0; x <= x1; x++) {
    put("Bridge", x, FY, "woodbridge-deck-n");
    put("Bridge", x, FY + 1, "woodbridge-deck-s");
    put("Bridge", x, FY + 2, x === x0 || x === x1 ? "woodbridge-pier" : `woodbridge-arch-${x === x0 + 1 ? "l" : x === x1 - 1 ? "r" : "m"}`);
  }
  holes.push({ x: x0, y: FY, w: x1 - x0 + 1, h: 2 });
  block(x0, FY, x1 - x0 + 1, PARAPET.n / T);
  block(x0, FY + 2 - PARAPET.s / T, x1 - x0 + 1, PARAPET.s / T);
}
// สะพานไม้แนวเหนือ-ใต้ข้ามลำธารหน้าศาลากลาง (X = 62..65, Y = 33..36) เชื่อมทางเดินจัตุรัสขึ้นหอนาฬิกา
for (let y = 33; y <= 36; y++) {
  for (let x = 62; x <= 65; x++) put("Bridge", x, y, `jetty-body-${x === 62 ? "l" : x === 65 ? "r" : "m"}`);
}
holes.push({ x: 62, y: 32.5, w: 4, h: 5.2 });
block(61.75, 33, 0.25, 4);
block(66.0, 33, 0.25, 4);

// สะพานไม้เล็กข้ามลำธารฝั่งตะวันตกหน้าตีนดอย (X = 41..47, Y = 23..24) เชื่อมทางเดินสู่น้ำพุร้อนและเหมือง
for (let x = 41; x <= 47; x++) {
  put("Bridge", x, 23, "woodbridge-deck-n");
  put("Bridge", x, 24, "woodbridge-deck-s");
  put("Bridge", x, 25, x === 41 || x === 47 ? "woodbridge-pier" : `woodbridge-arch-${x === 42 ? "l" : x === 46 ? "r" : "m"}`);
}
holes.push({ x: 41, y: 23, w: 7, h: 2 });
block(41, 23, 7, PARAPET.n / T);
block(41, 25 - PARAPET.s / T, 7, PARAPET.s / T);

// สะพานหลักยกสูงใน town-plaza (BY = 60 world → local y = 18, x = 35.5) ลอดใต้ได้ (level 0/1)
const BY = 60, BX0 = 74, BX1 = 84;
["pier", "l", "r", "pier", "l", "m", "r", "pier", "l", "r", "pier"].forEach((f, i) => {
  const x = BX0 + i;
  put("Bridge", x, BY, "bridge-deck-n");
  put("Bridge", x, BY + 1, "bridge-deck-s");
  put("Bridge", x, BY + 2, f === "pier" ? "bridge-pier" : `bridge-arch-${f}`);
});
for (const c of [1, 2] as const) {
  for (const [dy, part] of (["n", "s", "f"] as const).entries()) {
    put("Bridge", BX0 - 3 + c, BY + dy, `sidestairs-east-${c}-${part}`);
    put("Bridge", BX1 + 3 - c, BY + dy, `sidestairs-west-${c}-${part}`);
  }
}
for (const x of [BX0, BX1]) block(x, BY, 1, 2.8);
for (const x of [BX0 - 2, BX1 + 1]) {
  block(x, BY, 2, PARAPET.n / T);
  block(x, BY + 2 - PARAPET.s / T, 2, PARAPET.s / T + 0.8);
}
const solid1Plaza: Rect[] = [
  { x: 44, y: 42, w: 56, h: BY - 42 + PARAPET.n / T },
  { x: 44, y: BY + 2 - PARAPET.s / T, w: 56, h: 80 - BY - 2 + PARAPET.s / T },
  { x: 44, y: BY, w: BX0 - 2 - 44, h: 2 },
  { x: BX1 + 3, y: BY, w: 100 - BX1 - 3, h: 2 },
];

// สะพานไม้ยกสูงข้ามปากคลองท่าเรือ (town-docks: Y = 83, level 1) เพื่อให้เดินข้ามและพายเรือลอดใต้ได้
const DBY = 83, DBX0 = 76, DBX1 = 82;
["pier", "l", "m", "m", "m", "r", "pier"].forEach((f, i) => {
  const x = DBX0 + i;
  put("Bridge", x, DBY, "woodbridge-deck-n");
  put("Bridge", x, DBY + 1, "woodbridge-deck-s");
  put("Bridge", x, DBY + 2, f === "pier" ? "woodbridge-pier" : `woodbridge-arch-${f}`);
});
for (const c of [1, 2] as const) {
  for (const [dy, part] of (["n", "s", "f"] as const).entries()) {
    put("Bridge", DBX0 - 3 + c, DBY + dy, `sidestairs-east-${c}-${part}`);
    put("Bridge", DBX1 + 3 - c, DBY + dy, `sidestairs-west-${c}-${part}`);
  }
}
const solid1Docks: Rect[] = [
  { x: 44, y: 80, w: 56, h: DBY - 80 + PARAPET.n / T },
  { x: 44, y: DBY + 2 - PARAPET.s / T, w: 56, h: 100 - DBY - 2 + PARAPET.s / T },
  { x: 44, y: DBY, w: DBX0 - 2 - 44, h: 2 },
  { x: DBX1 + 3, y: DBY, w: 100 - DBX1 - 3, h: 2 },
];

// ลานไม้ท่าเรือ (Harbor Boardwalk x=55..72, y=86..89) + ท่าเรือไม้ 2 ท่า (y=90..95)
for (let y = 86; y <= 89; y++) {
  for (let x = 55; x <= 72; x++) {
    put("Bridge", x, y, `jetty-body-${x === 55 ? "l" : x === 72 ? "r" : "m"}`);
  }
}
holes.push({ x: 55, y: 85.5, w: 18, h: 4.5 });
const JETTIES: [number, number, number][] = [[56, 90, 95], [69, 90, 95]];
for (const [x0, yStart, yEnd] of JETTIES) {
  for (let y = yStart; y <= yEnd; y++) {
    ["l", "m", "r"].forEach((c, k) => put("Bridge", x0 + k, y, `jetty-${y === yEnd ? "end" : "body"}-${c}`));
  }
  holes.push({ x: x0 + 0.1, y: yStart - 0.5, w: 2.8, h: yEnd + 1.2 - yStart });
}

// สะพานไม้กลางทะเลสาบ (`LAKE_CX=152, LAKE_CY=52`: world x=151..153, y=54..61) + ท่าตกปลาฝั่งขวา
for (let y = 54; y <= 61; y++) {
  ["l", "m", "r"].forEach((c, k) => put("Bridge", 151 + k, y, `jetty-${y === 54 ? "end" : "body"}-${c}`));
}
holes.push({ x: 151.1, y: 53.5, w: 2.8, h: 8.2 });
for (let y = 51; y <= 52; y++) {
  for (let x = 159; x <= 162; x++) put("Bridge", x, y, `jetty-body-${x === 159 ? "l" : x === 162 ? "r" : "m"}`);
}
holes.push({ x: 158.8, y: 51.0, w: 4.0, h: 2.0 });

// น้ำ = ทึบสำหรับคนเดิน (ยกเว้นสะพาน/ท่าเรือ)
for (let j = Y0; j < Y1; j++) {
  for (let i = X0; i < X1; i++) {
    if (!wet(i, j)) continue;
    let k = i;
    while (k < X1 && wet(k + 1, j)) k++;
    let parts: Rect[] = [{ x: i - 0.5, y: j - 0.5, w: k - i + 1, h: 1 }];
    for (const h of holes) parts = parts.flatMap((r) => minus(r, h));
    solid.push(...parts);
    i = k;
  }
}

// ---------- ของตกแต่ง (`Props` ทุกตัวมีอยู่ใน PROP_SPRITES) ----------
type Prop = { k: string; x: number; y: number };
const decor: Prop[] = [];
const prop = (k: string, x: number, y: number, c?: [number, number]) => {
  decor.push({ k, x, y });
  if (c) block(x - c[0] / 2, y - c[1], c[0], c[1]);
};

// จัตุรัส & ย่านศาลากลาง (เพิ่มระยะเดินรอบสะพานกลางเมือง & แยกสวนสาธารณะเหนือบันได)
prop("fountain", 64, 60.0, [3.8, 2.6]);
for (const [x, y] of [[58.6, 54.5], [68.2, 54.5], [58.6, 62.6], [67.8, 62.6], [59.8, 30], [68.2, 30]] as Pt[]) prop("planter-0", x, y, [1.5, 0.5]);
for (const [x, y] of [[60.5, 36.2], [67.5, 36.2], [57.5, 58], [70.2, 58]] as Pt[]) prop("topiary-0", x, y, [0.8, 0.5]);
for (const [x, y] of [[59, 17 + 4.2], [69, 17 + 4.2], [88.2, 68.2], [93.8, 68.2], [51.2, 53.2], [75.2, 53.2], [66.2, 68.2]] as Pt[]) prop("flowers", x, y, [1.2, 0.4]);
for (const [x, y] of [[60.2, 52.5], [66.8, 52.5], [60.2, 64.5], [84.5, 54], [85.5, 62], [58, 85.2], [69, 85.2]] as Pt[]) prop("bench", x, y, [1.4, 0.4]);
prop("trash-bin", 56.5, 58.2, [0.6, 0.4]); prop("trash-bin", 71.5, 58.2, [0.6, 0.4]);
prop("sign", 70.5, 58, [0.4, 0.3]); prop("sign", 45.5, 60.5, [0.4, 0.3]); prop("sign", 96, 56, [0.4, 0.3]);
prop("crates", 57.5, 88.0, [1.5, 0.8]); prop("crates", 70.2, 88.0, [1.5, 0.8]); prop("crates", 56, 61, [1.5, 0.8]);
prop("crates", 56.2, 94.0, [1.2, 0.7]); prop("crates", 71.4, 94.0, [1.2, 0.7]); // มัดเรือริมท่าเทียบ
prop("barrel-0", 54.5, 88.5, [0.7, 0.5]); prop("barrel-1", 73.2, 88.5, [0.7, 0.5]);
prop("barrel-0", 46.2, 60.8, [0.7, 0.5]); prop("crates", 53.2, 72.5, [1.5, 0.8]);
for (const x of [87.5, 88.5, 93.5, 94.5]) prop("fence-h", x, 68.3, [0.9, 0.3]);
for (const l of lots.filter((q) => q.name.startsWith("stall-"))) decor.push({ k: "stall-empty", x: l.x + l.w / 2, y: l.y + l.h });

// ท่าเรือใหม่ (#307) — Harbor Shack + เรือประมงและเรือท่องเที่ยวเทียบข้างท่าไม้ชัดเจน
prop("harbor-shack", 64, 87.2, [4.6, 2.2]);
decor.push({ k: "fishing-boat", x: 53.4, y: 93.8 }, { k: "tour-boat", x: 73.6, y: 94.2 });
decor.push({ k: "boat", x: 63.5, y: 94.5 }, { k: "boat", x: 79.5, y: 74 });

// ภูเขา & เหมืองซ้ายบน (#308) — ปากเหมืองชิดหน้าผา + รางรถรางโค้ง (arch/v/end) + รถแร่ + โรงอุปกรณ์ + คริสตัล
prop("mine", 12.5, 9.2, [2.6, 0.6]);
prop("mine-crane", 18.0, 9.0, [2.2, 1.0]);
prop("mine-shed", 29.0, 10.2, [3.6, 1.6]);
decor.push(
  { k: "mine-track-h", x: 13.5, y: 11.6 },
  { k: "mine-track-h", x: 15.5, y: 11.6 },
  { k: "mine-track-h", x: 17.5, y: 11.6 },
  { k: "mine-track-h", x: 19.5, y: 11.6 },
  { k: "mine-track-h", x: 21.5, y: 11.6 },
  { k: "mine-track-h", x: 23.5, y: 11.6 },
  { k: "mine-track-arch", x: 25.5, y: 12.0 },
  { k: "mine-track-v", x: 26.2, y: 13.8 },
  { k: "mine-track-end", x: 26.2, y: 15.2 },
);
prop("minecart-ore", 17.2, 11.6, [1.2, 0.7]);
prop("minecart-empty", 22.0, 11.6, [1.2, 0.7]);
prop("ore-gold", 9.6, 10.8, [1.2, 0.6]);
prop("ore-mix", 11.0, 12.8, [1.2, 0.6]);
prop("crystal-small", 33.4, 10.4, [1.0, 0.6]);
prop("crystal-large", 35.2, 11.2, [1.2, 0.6]);
prop("ore-crates", 24.0, 10.2, [1.4, 0.7]);
prop("ore-barrels", 31.8, 11.6, [1.3, 0.7]);
prop("onsen", 30.6, 25.8, [5.8, 2.8]);
prop("bench", 23.5, 22.0, [1.4, 0.4]);
prop("sign", 47.5, 28.5, [0.4, 0.3]);
for (const [x, y] of [[7, 19], [37, 18], [35, 26], [33, 22.5], [10, 27], [38, 36], [76, 29], [83, 47], [76, 70], [42, 16.5], [46, 30.5], [76.5, 45.5], [82.5, 45.5]] as Pt[]) prop(`rock-${(x | 0) % 2}`, x, y, [1.4, 0.6]);
for (const [x, y] of [[76.2, 23], [83.2, 32], [75.8, 51], [83.2, 54], [75.8, 76], [74.5, 89], [86, 89], [46, 17], [42.5, 31]] as Pt[]) decor.push({ k: `tall-grass-${(x | 0) % 3}`, x, y });

// น้ำตกฝั่งตะวันตก: ห้อมล้อมข้างน้ำตกด้วยโขดหินและพุ่มไม้-ต้นกกไม่ให้ดูเป็นแผ่นสี่เหลี่ยมแปะทับ
for (const [x, y] of [
  [41.4, 13.5], [46.4, 13.5], [41.5, 16.2], [46.2, 16.4],
  [41.4, 28.0], [46.4, 28.2], [41.6, 30.8], [46.0, 31.0],
] as Pt[]) {
  prop(`rock-${(Math.round(x + y)) % 2}`, x, y, [1.2, 0.5]);
  decor.push({ k: `tall-grass-${(Math.round(x * 3 + y)) % 3}`, x: x + (x < 44 ? -0.9 : 0.9), y: y + 0.3 });
}

// ชายหาดตะวันตก & อ่าวขวา + หิน/ต้นกกปากอ่าวช่วยไล่รอยต่อคลอง-ทะเล
for (const [x, y] of [[9, 82], [17.5, 84], [26.5, 81.5]] as Pt[]) prop("parasol", x, y, [0.4, 0.3]);
decor.push({ k: "beach-mat-0", x: 11.5, y: 83.2 }, { k: "beach-mat-1", x: 24.5, y: 82.8 });
decor.push({ k: "log-2", x: 16, y: 78.5 }, { k: "log-2", x: 31, y: 79.2 });
decor.push({ k: "boat", x: 38.5, y: 92 });
for (const [x, y] of [[42, 88], [89, 87.5], [96, 90], [74.5, 86.2], [85.2, 86.5], [88.4, 89.2], [102.5, 92.8]] as Pt[]) {
  prop(`rock-${(Math.round(x)) % 2}`, x, y, [1.2, 0.5]);
}
for (const [x, y] of [[74.0, 85.2], [85.8, 85.4], [87.5, 87.8], [93.5, 89.0], [100.5, 91.5]] as Pt[]) {
  decor.push({ k: `tall-grass-${(Math.round(x * 2)) % 3}`, x, y });
}

// หมู่บ้านทะเลสาบ (#309) + ศาลากลางน้ำ + ท่าตกปลา + พร็อพริมตลิ่งหนาแน่น (ต้นกก + หินตลิ่ง + ดอกไม้เบรกขอบหยัก) + ลานบ่อน้ำป่าเหนือ
prop("board", 106, 53.2, [2.6, 0.5]);
for (const y of [53.6, 58.2]) prop("pillar", 102, y, [0.8, 0.5]);
prop("lake-gazebo", 152.5, 53.6, [3.2, 1.8]);
decor.push({ k: "lake-pier-h", x: 160.5, y: 52.6 });
// วางต้นกก ดอกไม้ และโขดหินกระจายตามขอบทะเลสาบโค้งเว้ารอบทิศ (เว้นทางสะพานไม้ y=54..61 และท่าตกปลาฝั่งขวา)
for (let k = 0; k < 28; k++) {
  const ang = (k / 28) * Math.PI * 2;
  const rx = 9.8 + Math.sin(ang * 3 + 0.5) * 0.75 + Math.cos(ang * 5 - 0.3) * 0.4;
  const ry = 8.8 + Math.cos(ang * 3 - 0.4) * 0.65 + Math.sin(ang * 4 + 0.6) * 0.35;
  const lx = LAKE_CX + Math.cos(ang) * rx;
  const ly = LAKE_CY + Math.sin(ang) * ry;
  if (lx > 149.8 && lx < 154.5 && ly > 53) continue; // เว้นทางสะพานไม้เข้าศาลา
  if (lx > 158.5 && ly > 50.0 && ly < 53.6) continue; // เว้นท่าตกปลาฝั่งขวา
  if (k % 5 === 0) decor.push({ k: `rock-${k % 2}`, x: lx, y: ly });
  else if (k % 4 === 1) decor.push({ k: "flowers", x: lx + Math.cos(ang) * 0.5, y: ly + Math.sin(ang) * 0.4 });
  else decor.push({ k: `tall-grass-${k % 3}`, x: lx, y: ly });
}
// จุดพักผ่อน & ชมวิวปลายถนนสายใต้ของหมู่บ้าน (เชื่อมลงอ่าวขวา-ท่าเรือ)
prop("bench", 147, 92.2, [1.4, 0.4]);
prop("sign", 150.5, 92.6, [0.4, 0.3]);
prop("flowers", 144.8, 92.5);
prop("flowers", 154.5, 93.2);
// ทางเข้า Ranch Hub (จบถนนฝั่งตะวันออกอย่างชัดเจนด้วยป้าย + กองฟาง ไม่วิ่งชนขอบจอ)
prop("sign", 205.5, 52.2, [0.4, 0.3]);
prop("hay-round", 207.2, 53.8, [1.4, 0.8]);
prop("barrel-0", 206.8, 55.6, [0.7, 0.5]);
// ลานบ่อน้ำศักดิ์สิทธิ์ปลายทางป่าเหนือ (x=176, y=13) เพื่อปิดท้ายทางเดินธรรมชาติ
prop("stone-well", 176, 12.2, [1.6, 1.0]);
prop("bench", 172.5, 13.5, [1.4, 0.4]);
prop("flowers", 179, 13.5, [1.0, 0.4]);
prop("sign", 176, 15.2, [0.4, 0.3]);

// Ranch Hub (ฝั่งขวาของ farm-lane-1: world x = 194..221)
prop("windmill", 203, 24, [2.8, 2.0]);
prop("barn", 212, 24, [6.6, 3.2]);
prop("coop", 200, 31, [5.6, 2.2]);
prop("hay-stack", 197, 41, [1.8, 1.0]);
prop("hay-round", 201, 41, [1.4, 0.8]);
prop("trough-h", 207, 39, [1.8, 0.8]);
prop("trough-v", 214, 39, [1.0, 1.4]);
prop("crates", 216, 27, [1.4, 0.7]);
prop("barrel-0", 196.5, 32, [0.7, 0.5]);
prop("stone-well", 198, 29, [1.6, 1.0]);
prop("clothesline", 195, 31.5, [1.8, 0.6]);
prop("hay-stack", 214, 34, [1.8, 1.0]);
prop("bench", 196, 52, [1.4, 0.4]);
prop("cow-front", 205, 42, [1.4, 0.8]);
prop("cow-right", 210, 44, [1.4, 0.8]);
prop("sheep-front", 215, 41, [1.2, 0.7]);
prop("sheep-left", 218, 44, [1.2, 0.7]);
prop("chicken-front", 199, 34, [0.8, 0.5]);
prop("chicken-right", 203, 34.5, [0.8, 0.5]);
for (let x = 197; x <= 219; x++) {
  if (x < 201 || x > 203) prop("fence-h", x + 0.5, 47, [1, 0.35]);
  prop("fence-h", x + 0.5, 36, [1, 0.35]);
}
for (let y = 36; y < 47; y++) for (const x of [197, 220]) prop("fence-v", x, y + 0.9, [0.25, 1]);

// เสาไฟถนน (รวมทางเดินหินเชื่อมหอนาฬิกา-จัตุรัส และจุดชมวิวปลายถนนใต้หมู่บ้าน)
const lamps: Pt[] = [];
const lamp = (x: number, y: number) => { put("Above", x, y - 1, "lamp-top"); put("Walls", x, y, "lamp-base"); block(x + 0.35, y + 0.4, 0.35, 0.4); lamps.push([x + 0.5, y - 0.5]); };
for (const [x, y] of [
  [59, 54], [69, 54], [58, 62], [68, 62], [61, 32], [67, 32], [61, 45], [67, 45],
  [74, 58], [85, 58], [86, 65], [60, 77], [67, 77],
  [58, 85], [69, 85], [38, 84],
  [103, 53], [103, 58], [138, 53], [164, 53], [151, 41], [151, 68], [192, 53], [148, 93],
] as Pt[]) lamp(x, y);

// ที่ดินผู้เล่นทั้ง 8 แปลง: Silo, Storage Barn, Shipping Bin + รั้วเฉพาะหน้าบ้าน Level 1 + พร็อพเฉพาะบ้าน + แปลงดิน
const stored = homes.flatMap((h) => h.stores.map(([k, x, y]) => ({ k, plot: h.n, x, y, w: STORE[k].w, h: STORE[k].h })));
for (const s of stored) {
  decor.push({ k: STORE[s.k].sprite, x: s.x + s.w / 2, y: s.y + s.h });
  block(s.x, s.y, s.w, s.h);
}
for (const h of homes) {
  // รั้วเบาเฉพาะขอบหน้าของโซน Level 1 (ใช้ h.l1 และความกว้าง 14 ช่อง)
  const yGate = h.lane === "S" ? h.l1.y + h.l1.h : h.l1.y;
  for (let x = h.l1.x; x < h.l1.x + h.l1.w; x++) {
    if (Math.abs(x + 0.5 - h.gate) > 1.4 && (x % 2 === 0 || Math.abs(x + 0.5 - h.gate) < 3)) prop("fence-h", x + 0.5, yGate + 0.2, [1, 0.2]);
  }
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) put("Walls", h.fx + i, h.fy + j, (i + j * 3 + h.n) % 5 ? "tilled" : "tilled-wet");
  prop("mail", h.gate + 2.1, h.lane === "S" ? yGate + 1.15 : yGate - 0.4, [1.2, 0.3]);
  const sideProp = ["flowers", "bench", "barrel-0", "crates", "hay-round", "flowers", "bench", "topiary-0"][h.n - 1]!;
  prop(sideProp, h.fx + 0.6, h.hy + 2.7);
}

// ---------- ต้นไม้/พุ่มไม้ธรรมชาติ (Dense Forest Clusters + Open Sunlit Meadows + ป่าสนเต็มมุมขวาล่าง ไม่โปรยแบบ Confetti) ----------
const SEAM_CLEAR: [number, number, number, number][] = [
  [54, 23, 4, 6], [47, 40, 6, 4], [61, 40, 6, 4], [42, 57, 4, 6],
  [61, 78, 6, 4], [42, 81, 4, 6], [98, 53, 4, 6], [98, 17, 4, 6], [98, 83, 4, 6],
];
// แนวป่าขอบแมพ + เนินป่าสนมุมขวาล่าง (แทน Void สีเขียวเข้มเดิม!)
const isSePineForest = (x: number, y: number) =>
  (x >= 184 && y >= 76 && (x - 184) * 0.65 + (y - 76) * 0.85 > 7) ||
  (x >= 198 && y >= 58);
const isEdgeWoodland = (x: number, y: number) =>
  isSePineForest(x, y) ||
  y < 7.5 ||
  (x < 8.5 && y < 62) ||
  (x > 213 && y > 52) ||
  (x > 100 && y > 96.5);

// ดงป่าหลักที่จัดกลุ่มชัดเจนระหว่างโซน (เพื่อเปิดทุ่งหญ้าโล่งให้สายตาได้พักแทนการโปรยต้นไม้ทั่วแมพ)
const FOREST_GROVES: [number, number, number, number, boolean][] = [
  // [cx, cy, rx, ry, preferPine]
  [92, 37, 8.5, 6.0, false],    // ดงไม้กั้นระหว่างพิพิธภัณฑ์กับตำรวจ
  [98, 68, 7.5, 7.0, false],    // ดงไม้เชื่อมบ้าน NPC กับหมู่บ้านฟาร์มฝั่งตะวันตก
  [104, 80, 7.0, 5.5, false],   // ดงไม้ริมโค้งทางไปอ่าวขวา
  [109, 27, 8.0, 6.5, true],    // ดงสนด้านตะวันตกเฉียงเหนือของ Plot 1
  [149, 21, 5.5, 5.5, false],   // กลุ่มไม้ร่มรื่นคั่นกลางระหว่าง Plot 1 & Plot 2
  [189, 17, 9.5, 6.5, true],    // ดงสนเหนือหมู่บ้านฝั่งขวา (ทางเข้า Ranch Hub)
  [185, 92, 12.0, 7.5, true],   // ดงสนต่อเนื่องทางใต้-ตะวันออกเฉียงใต้
  [210, 78, 16.0, 18.0, true],  // ผืนป่าสนหนาแน่นเต็มมุมขวาล่าง (แทน Void Cutoff)
  [213, 62, 10.0, 9.0, true],   // ดงสนขวาสุดใต้ทางแยก Ranch Hub
  [24, 46, 11.0, 7.5, false],   // ดงไม้บนเนินเหนือชายหาดฝั่งตะวันตก
  [37, 45, 7.0, 6.0, false],    // ดงไม้ข้างทางลงจัตุรัสฝั่งตะวันตก
  [114, 10, 12.0, 5.5, true],   // ดงสนแนวเขาทางเหนือ
  [158, 7, 15.0, 4.5, true],    // ดงสนขอบเหนือกลางแมพ
  [73, 10, 6.5, 5.5, true],     // ดงสนข้างหอนาฬิกาฝั่งตะวันออก
  [53, 12, 6.0, 5.5, true],     // ดงสนข้างหอนาฬิกาฝั่งตะวันตก
];
const inGrove = (x: number, y: number) => {
  let best = 0;
  let pine = false;
  for (const [cx, cy, rx, ry, p] of FOREST_GROVES) {
    const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
    if (d < 1) {
      const strength = 1 - d;
      if (strength > best) { best = strength; pine = p; }
    }
  }
  return { strength: best, pine };
};

const clear = (x: number, y: number, m: number) =>
  x > 0.8 && x < X1 - 0.8 && y > 1.5 && y < Y1 - 0.8 &&
  dirtDist(x, y) > m && stoneDist(x, y) > m &&
  !SEAM_CLEAR.some(([sx, sy, sw, sh]) => x >= sx && x <= sx + sw && y >= sy && y <= sy + sh) &&
  AROUND.every(([a, b]) => !wet(Math.round(x + a), Math.round(y + b)) && terrain(Math.round(x + a), Math.round(y + b)) !== "sand") &&
  !built(Math.round(x), Math.round(y)) &&
  [wallTop, CLIFF_CIVIC_W, CLIFF_CIVIC_E, CLIFF_MINE_BACK, CLIFF_LOW, CLIFF_HIGH, CLIFF_BEACH, CLIFF_NE].every((f) => {
    const t = f(Math.floor(x));
    return t > 900 || y < t - 0.5 || y > t + 4.4;
  }) &&
  !decor.some((d) => Math.abs(d.x - x) < 2.0 && y > d.y - 2.2 && y < d.y + 1.8) &&
  !lots.some((l) => x > l.x - 1 && x < l.x + l.w + 1 && y > l.y - 1.2 && y < l.y + l.h + 2.4) &&
  !homes.some((h) => x > h.l1.x - 0.9 && x < h.l1.x + h.l1.w + 0.9 && y > h.l1.y - 0.9 && y < h.l1.y + h.l1.h + 0.9) &&
  !([[110, 29], [110, 21], [138, 29], [164, 29], [55, 72], [20, 24], [26, 24], [28, 21]] as Pt[]).some(([wx, wy]) => Math.hypot(x - (wx + 0.5), y - (wy + 0.5)) < 1.3) &&
  !(x > 195 && x < 221 && y > 19 && y < 49) &&
  !(x > 8 && x < 39 && y > 5 && y < 17) &&
  !(x > 52 && x < 75 && y > 84 && y < 97) && // ลานไม้ท่าเรือ
  !(x > 52 && x < 77 && y > 47 && y < 74); // ลานจัตุรัสโปร่ง

const palms: Pt[] = [];
for (let n = 0; n < 1200; n++) {
  const x = rnd(n, 7, 71) * X1, y = 74 + rnd(n, 8, 71) * 20;
  if (!AROUND.every(([a, b]) => ["sand", "grass"].includes(terrain(Math.round(x + a), Math.round(y + b)))) ||
      !AROUND.some(([a, b]) => terrain(Math.round(x + a), Math.round(y + b)) === "sand") ||
      y > shore(x) - 2.6 || dirtDist(x, y) < 1.2 || stoneDist(x, y) < 1.2 || (x > 54 && x < 86) ||
      palms.some(([a, b]) => Math.hypot(a - x, b - y) < 3.0) ||
      decor.some((d) => Math.hypot(d.x - x, d.y - y) < 2.2)) continue;
  palms.push([x, y]);
  prop(n % 3 === 0 ? `palm-young-${n % 2}` : `palm-${n % 2}`, x, y, [0.5, 0.4]);
}
const trees: Pt[] = [];
// ขั้นที่ 1: ป่าสนแน่นขอบฉาก + ดงไม้ทึบระหว่างโซน + เนินป่าสนผสมไม้ใบมุมขวาล่าง (แน่นมีมิติ ไม่กระจายแบบ Confetti)
for (let n = 0; n < 42000; n++) {
  const x = rnd(n, 1, 61) * X1, y = 1.6 + rnd(n, 2, 61) * (H - 2.4);
  const edge = isEdgeWoodland(x, y);
  const grove = inGrove(x, y);
  if (!edge && grove.strength <= 0) continue;
  const minSpacing = isSePineForest(x, y) ? 1.42 : edge ? 1.55 : grove.strength > 0.4 ? 1.5 : 1.95;
  if (!clear(x, y, edge ? 1.1 : 1.35) || trees.some(([a, b]) => Math.hypot(a - x, (b - y) * 1.05) < minSpacing)) continue;
  trees.push([x, y]);
  const isPine = isSePineForest(x, y)
    ? n % 5 !== 0
    : edge
      ? n % 4 !== 0
      : grove.pine
        ? n % 3 !== 0
        : false;
  const key = isPine
    ? (n % 5 === 0 ? `pine-young-${n % 2}` : `pine-${n % 2}`)
    : (n % 4 === 0 ? `tree-young-${n % 2}` : `tree-${n % 3}`);
  prop(key, x, y, [0.5, 0.4]);
}
// ขั้นที่ 2: พุ่มไม้ ดอกไม้ โขดหิน และตอไม้ประดับชายป่า + แนวหินป่าสนมุมขวาล่าง & ทุ่งโล่ง
for (let n = 0; n < 6200; n++) {
  const x = rnd(n, 3, 67) * X1, y = 2 + rnd(n, 4, 67) * (H - 3);
  const nearTree = trees.some(([a, b]) => Math.hypot(a - x, b - y) < 3.4);
  const grove = inGrove(x, y);
  const inSe = isSePineForest(x, y);
  if (!nearTree && grove.strength <= 0 && !inSe && n % 6 !== 0) continue;
  if (!clear(x, y, 0.85) || trees.some(([a, b]) => Math.hypot(a - x, b - y) < 1.35)) continue;
  trees.push([x, y]);
  const k = !nearTree && grove.strength <= 0 && !inSe
    ? (n % 3 === 0 ? "flowers" : `tall-grass-${n % 3}`)
    : inSe && n % 6 === 0 ? "rock-0"
    : n % 11 === 0 ? `stump-${n % 3}` : n % 8 === 0 ? "rock-1" : n % 7 === 0 ? "log-0" : n % 4 === 0 ? "flowers" : `bush-${n % 3}`;
  prop(k, x, y, k === "flowers" || k.startsWith("tall-grass") ? undefined : [0.7, 0.4]);
}

// ---------- ตัดเป็น 6 ชิ้น + edge + Zones ----------
type Zone = { type: string; name: string; x: number; y: number; w: number; h: number; props?: Record<string, string | number> };
const zones = new Map<string, Zone[]>(PIECES.map((p) => [p.name, []]));
const zone = (piece: string, z: Zone) => { const p = PIECES.find((q) => q.name === piece)!; zones.get(piece)!.push({ ...z, x: z.x - p.x, y: z.y - p.y }); };

for (const l of lots) zone(l.piece, { type: "lot", name: l.name, x: l.x, y: l.y, w: l.w, h: l.h });
for (const s of stored) zone("farm-lane-1", { type: "store", name: s.k, x: s.x, y: s.y, w: s.w, h: s.h, props: { plot: String(s.plot) } });
for (const h of homes) BALANCE.land.levels.forEach((_, i) => zone("farm-lane-1", { type: "land", name: `${h.n}-${i + 1}`, ...landRect(h, i), props: { plot: String(h.n), tier: i + 1 } }));
for (const h of homes) zone("farm-lane-1", { type: "plot", name: String(h.n), x: h.fx, y: h.fy, w: 4, h: 4 });

zone("town-plaza", { type: "spawn", name: "start", x: 64, y: 61.5, w: 0, h: 0 });
for (const [name, x, level] of [
  ["ตีนสะพานตะวันตก", BX0 - 2, 0], ["หัวสะพานตะวันตก", BX0 - 1, 1],
  ["หัวสะพานตะวันออก", BX1 + 1, 1], ["ตีนสะพานตะวันออก", BX1 + 2, 0],
] as const) zone("town-plaza", { type: "level", name, x, y: BY, w: 1, h: 2, props: { level } });

for (const [name, x, level] of [
  ["ตีนสะพานท่าเรือตะวันตก", DBX0 - 2, 0], ["หัวสะพานท่าเรือตะวันตก", DBX0 - 1, 1],
  ["หัวสะพานท่าเรือตะวันออก", DBX1 + 1, 1], ["ตีนสะพานท่าเรือตะวันออก", DBX1 + 2, 0],
] as const) zone("town-docks", { type: "level", name, x, y: DBY, w: 1, h: 2, props: { level } });

// ท่าเรือพาย & โซนตกปลา (#212)
zone("town-docks", { type: "boatDock", name: "town-docks-dock", x: 60, y: 92, w: 8, h: 4 });
zone("town-docks", { type: "fishingZone", name: "town-docks-nearshore", x: 60, y: 87, w: 24, h: 9, props: { kind: "nearshore" } });
zone("town-docks", { type: "fishingZone", name: "town-docks-offshore", x: 74, y: 96, w: 12, h: 4, props: { kind: "offshore" } });
zone("beach", { type: "boatDock", name: "beach-dock", x: 35, y: 91, w: 6, h: 5 });
zone("beach", { type: "fishingZone", name: "beach-nearshore", x: 30, y: 89, w: 10, h: 6, props: { kind: "nearshore" } });
zone("beach", { type: "fishingZone", name: "beach-reef", x: 34, y: 94, w: 8, h: 5, props: { kind: "reef" } });
zone("farm-lane-1", { type: "fishingZone", name: "lake-nearshore", x: 147, y: 51, w: 10, h: 8, props: { kind: "nearshore" } });

// จุดเชื่อม edge
const houses: Rect[] = lots.filter(kindAt);
const free = (x: number, y: number) => ![...solid, ...houses].some((r) => r.x < x + 1 && r.x + r.w > x && r.y < y + 1 && r.y + r.h > y);
const edgeCount = new Map<string, number>();
const nextEdge = (piece: string, side: "N" | "S" | "E" | "W") => {
  const k = `${piece}:${side}`;
  const n = (edgeCount.get(k) ?? 0) + 1;
  edgeCount.set(k, n);
  return `${side}${n}`;
};
const addHSeam = (up: string, down: string, y: number, xList: number[]) => {
  xList.forEach((x) => {
    for (let k = 0; k < 4; k++) if (!free(x + k, y - 1) || !free(x + k, y)) throw new Error(`seam ${up}<->${down} blocked at (${x + k},${y})`);
    zone(up, { type: "edge", name: nextEdge(up, "S"), x, y: y - 1, w: 4, h: 1 });
    zone(down, { type: "edge", name: nextEdge(down, "N"), x, y, w: 4, h: 1 });
  });
};
const addVSeam = (left: string, right: string, x: number, yList: number[]) => {
  yList.forEach((y) => {
    for (let k = 0; k < 4; k++) if (!free(x - 1, y + k) || !free(x, y + k)) throw new Error(`seam ${left}<->${right} blocked at (${x},${y + k})`);
    zone(left, { type: "edge", name: nextEdge(left, "E"), x: x - 1, y, w: 1, h: 4 });
    zone(right, { type: "edge", name: nextEdge(right, "W"), x, y, w: 1, h: 4 });
  });
};

addVSeam("mountain", "town-civic", 56, [24]);
addHSeam("mountain", "town-plaza", 42, [48]);
addHSeam("town-civic", "town-plaza", 42, [62]);
addVSeam("beach", "town-plaza", 44, [58]);
addHSeam("town-plaza", "town-docks", 80, [62]);
addVSeam("beach", "town-docks", 44, [82]);
addVSeam("town-plaza", "farm-lane-1", 100, [54]);
addVSeam("town-civic", "farm-lane-1", 100, [18]);
addVSeam("town-docks", "farm-lane-1", 100, [84]);

// ---------- เขียน .tmj & town.world ----------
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

const smooth = (x: number, y: number, s: number) => { const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, m = (p: number, q: number, t: number) => p + (q - p) * t * t * (3 - 2 * t); return m(m(rnd(a, b, s), rnd(a + 1, b, s), u), m(rnd(a, b + 1, s), rnd(a + 1, b + 1, s), u), v); };
const doorsAt = lots.filter(kindAt).map((l) => [doorX(l), l.y + l.h] as Pt);
const edgeGap = grid((i, j) => { for (let r = 1; r <= 3; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (Math.max(Math.abs(a), Math.abs(b)) === r && land(i + a, j + b) === "grass") return r; return 4; });
const drift = grid((i, j) => {
  if (land(i, j) !== "path" || AROUND.some(([a, b]) => wet(i + a, j + b)) || doorsAt.some(([x, y]) => Math.abs(i - x) < 1.6 && j > y - 1 && j < y + 2.6)) return false;
  if ([...stoneRoads, ...dirtRoads].some((r) => near(r.pts, i, j) < Math.max(0.8, r.w - 0.45))) return false;
  const n = smooth(i / 2.6, j / 2.6, 301), gap = edgeGap(i, j);
  return gap === 1 ? n > 0.4 : gap === 2 ? n > 0.66 : n > 0.8 && rnd(i, j, 302) > 0.35;
});
for (let y = Y0; y < Y1; y++) {
  for (let x = X0; x < X1; x++) {
    const cs = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]] as Pt[];
    if (cs.some(([i, j]) => drift(i, j))) put("Snow", x, y, `snow-${cs.map(([i, j]) => (drift(i, j) || (land(i, j) === "grass" && !wet(i, j)) ? 1 : 0)).join("")}`);
  }
}

const save = (f: string, o: unknown) => writeFileSync(`${MAPS}/${f}`, JSON.stringify(o) + "\n");
const clip = (rs: Rect[], p: Rect): Zone[] => rs.flatMap((r) => {
  const x = Math.max(r.x, p.x), y = Math.max(r.y, p.y), x2 = Math.min(r.x + r.w, p.x + p.w), y2 = Math.min(r.y + r.h, p.y + p.h);
  return x2 - x > 0.01 && y2 - y > 0.01 ? [{ type: "", name: "", x: x - p.x, y: y - p.y, w: x2 - x, h: y2 - y }] : [];
});

for (const p of PIECES) {
  const inside = (x: number, y: number) => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h;
  const cut = (a: number[]) => Array.from({ length: p.w * p.h }, (_, i) => a[at((i % p.w) + p.x, Math.floor(i / p.w) + p.y)]!);
  const upperLayers: [string, Zone[]][] =
    p.name === "town-plaza" ? [["Collision@1", clip(solid1Plaza, p)]] :
    p.name === "town-docks" ? [["Collision@1", clip(solid1Docks, p)]] : [];
  save(`${p.name}.tmj`, tmj(p.w, p.h, LAYERS.map((l) => [l, cut(layers[l])]), [
    ["Collision", clip(solid, p)],
    ...upperLayers,
    ["LightSources", lamps.filter(([x, y]) => inside(x, y)).map(([x, y]) => ({ type: "lamp", name: "", x: x - p.x, y: y - p.y, w: 0, h: 0 }))],
    ["Props", decor.filter((d) => inside(d.x, d.y - 0.01)).map((d) => ({ type: "prop", name: d.k, x: d.x - p.x, y: d.y - p.y, w: 0, h: 0 }))],
    ["Zones", zones.get(p.name)!],
  ]));
}
save("town.world", { type: "world", onlyShowAdjacentMaps: false, maps: PIECES.map((p) => ({ fileName: `${p.name}.tmj`, x: p.x * T, y: p.y * T })) });

// ห้องข้างในเปล่า ๆ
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

// ---------- เรนเดอร์ภาพแผนที่จริงด้วย Sprite จริง + Ground Decals + Shadows ----------
type Label = { text: string; x: number; y: number; size?: number; color?: string };
const labels: Label[] = [
  { text: "เหมืองแร่", x: 18, y: 4.2, size: 28, color: "#ffe9a8" },
  { text: "น้ำพุร้อน", x: 29, y: 19, size: 22, color: "#ffe9a8" },
  { text: "ชายหาด", x: 19, y: 78.5, size: 28, color: "#ffe9a8" },
  { text: "ท่าเรือประมง", x: 64, y: 97, size: 24, color: "#ffe9a8" },
  { text: "จัตุรัสกลางเมือง", x: 64, y: 63.2, size: 20, color: "#fff" },
  { text: "หมู่บ้านทะเลสาบ (8 แปลง)", x: 151.5, y: 44.5, size: 24, color: "#ffe9a8" },
  { text: "Ranch Hub", x: 208, y: 16, size: 24, color: "#ffe9a8" },
];

async function withRealSprites(pr: Record<string, Rgba>, variant: 0 | 1 | 2 | 3) {
  const framePick = async (url: string, fw: number, fh: number, fIdx: number) => {
    const s = await readImage(`public/game/sprites/${url}`);
    const o = blank(fw, fh);
    const cols = Math.max(1, Math.floor(s.w / fw));
    const rows = Math.max(1, Math.floor(s.h / fh));
    const clamped = Math.min(cols * rows - 1, Math.max(0, fIdx));
    const sx = (clamped % cols) * fw, sy = Math.floor(clamped / cols) * fh;
    blit(o, s, 0, 0, sx, sy, fw, fh);
    return o;
  };
  const season = variant === 1 || variant === 3 ? 3 : 0;
  pr["tree-0"] = await framePick("nature/tree-broadleaf.png", 96, 128, season * 2);
  pr["tree-1"] = await framePick("nature/tree-broadleaf.png", 96, 128, season * 2 + 1);
  pr["tree-2"] = pr["tree-0"];
  pr["tree-young-0"] = await framePick("nature/tree-broadleaf-young.png", 64, 64, season * 2);
  pr["tree-young-1"] = await framePick("nature/tree-broadleaf-young.png", 64, 64, season * 2 + 1);
  pr["palm-0"] = await framePick("nature/tree-palm.png", 96, 128, 0);
  pr["palm-1"] = await framePick("nature/tree-palm.png", 96, 128, 1);
  pr["palm-young-0"] = await framePick("nature/tree-palm-young.png", 64, 64, 0);
  pr["palm-young-1"] = await framePick("nature/tree-palm-young.png", 64, 64, 1);
  pr["pine-0"] = await framePick("nature/tree-pine.png", 64, 128, season * 2);
  pr["pine-1"] = await framePick("nature/tree-pine.png", 64, 128, season * 2 + 1);
  pr["pine-young-0"] = await framePick("nature/tree-pine-young.png", 64, 64, season * 2);
  pr["pine-young-1"] = await framePick("nature/tree-pine-young.png", 64, 64, season * 2 + 1);
  for (let k = 0; k < 3; k++) {
    pr[`bush-${k}`] = await framePick("nature/bush-small.png", 32, 32, season * 3 + k);
    pr[`stump-${k}`] = await framePick("nature/tree-stump.png", 32, 32, k);
    pr[`tall-grass-${k}`] = await framePick("nature/tall-grass.png", 32, 32, k);
  }
  pr["rock-0"] = await framePick("nature/boulder.png", 64, 64, 0);
  pr["rock-1"] = await framePick("nature/stone-small.png", 32, 32, 0);
  pr["log-2"] = await framePick("nature/tree-log.png", 64, 32, 2);
  pr["beach-mat-0"] = await framePick("nature/beach-mat.png", 64, 32, 0);
  pr["beach-mat-1"] = await framePick("nature/beach-mat.png", 64, 32, 1);
  pr["barrel-0"] = await framePick("town/barrel.png", 32, 32, 0);
  pr["barrel-1"] = await framePick("town/barrel.png", 32, 32, 1);
  pr["planter-0"] = await framePick("town/planter.png", 64, 32, 0);
  pr["topiary-0"] = await framePick("town/topiary.png", 32, 64, 0);
  pr["trash-bin"] = await framePick("town/trash-bin.png", 32, 32, 0);
  pr.flowers = await framePick("town/wildflowers.png", 32, 32, 0);
  pr.parasol = await framePick("nature/parasol.png", 96, 96, 0);
  pr.onsen = await framePick("nature/hot-spring.png", 224, 160, 0);
  pr.mine = await framePick("nature/mine-entrance.png", 96, 96, 0);
  pr.boat = await framePick("nature/rowboat.png", 64, 128, 0);
  pr["harbor-shack"] = await framePick("buildings/harbor-shack.png", 160, 160, variant);
  pr.windmill = await framePick("buildings/windmill.png", 96, 160, variant);
  pr.barn = await framePick("buildings/barn.png", 224, 192, variant);
  pr.coop = await framePick("buildings/coop.png", 192, 160, variant);
  pr["fishing-boat"] = await framePick("town/fishing-boat.png", 192, 128, 0);
  pr["tour-boat"] = await framePick("town/tour-boat.png", 96, 160, 0);
  pr["lake-gazebo"] = await framePick("town/lake-gazebo.png", 128, 128, variant);
  pr["lake-pier-h"] = await framePick("town/lake-pier.png", 96, 96, 0);
  pr["hay-stack"] = await framePick("town/farm-props.png", 64, 64, 0);
  pr["hay-round"] = await framePick("town/farm-props.png", 64, 64, 1);
  pr["trough-h"] = await framePick("town/farm-props.png", 64, 64, 2);
  pr["trough-v"] = await framePick("town/farm-props.png", 64, 64, 3);
  pr["stone-well"] = await framePick("town/farm-props.png", 64, 64, 4);
  pr.clothesline = await framePick("town/farm-props.png", 64, 64, 5);
  pr["mine-track-h"] = await framePick("nature/mine-track-h.png", 64, 32, 0);
  pr["mine-track-v"] = await framePick("nature/mine-track-v.png", 32, 64, 0);
  pr["mine-track-arch"] = await framePick("nature/mine-track-arch.png", 128, 64, 0);
  pr["mine-track-end"] = await framePick("nature/mine-track-end.png", 64, 32, 0);
  pr["minecart-empty"] = await framePick("nature/minecart.png", 64, 64, 0);
  pr["minecart-ore"] = await framePick("nature/minecart.png", 64, 64, 1);
  pr["mine-shed"] = await framePick("nature/mine-shed.png", 128, 96, 0);
  pr["mine-crane"] = await framePick("nature/mine-crane.png", 96, 96, 0);
  pr["ore-gold"] = await framePick("nature/ore-crystals.png", 64, 64, 0);
  pr["crystal-small"] = await framePick("nature/ore-crystals.png", 64, 64, 1);
  pr["crystal-large"] = await framePick("nature/ore-crystals.png", 64, 64, 2);
  pr["ore-mix"] = await framePick("nature/ore-crystals.png", 64, 64, 3);
  pr["ore-crates"] = await framePick("nature/ore-crystals.png", 64, 64, 4);
  pr["ore-barrels"] = await framePick("nature/ore-crystals.png", 64, 64, 5);
  pr["cow-front"] = await framePick("animals/cow.png", 64, 64, 0);
  pr["cow-right"] = await framePick("animals/cow.png", 64, 64, 1);
  pr["sheep-front"] = await framePick("animals/sheep.png", 48, 48, 0);
  pr["sheep-left"] = await framePick("animals/sheep.png", 48, 48, 2);
  pr["chicken-front"] = await framePick("animals/chicken.png", 32, 32, 0);
  pr["chicken-right"] = await framePick("animals/chicken.png", 32, 32, 1);
  return pr;
}

function drawShadow(img: Rgba, cx: number, cy: number, rx: number, ry: number) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      if (x < 0 || y < 0 || x >= img.w || y >= img.h) continue;
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) {
        const i = (y * img.w + x) * 4;
        for (let k = 0; k < 3; k++) img.data[i + k] = Math.round(img.data[i + k]! * 0.78);
      }
    }
  }
}

// ปรับโทนสีหลังคาเฉพาะพรีวิวหมู่บ้าน (ไม่ซ้ำสีเดียว 16 หลังแบบ copy-paste)
const ROOF_TINTS: [number, number, number][] = [
  [184, 82, 62],  [78, 128, 76], [76, 108, 152], [198, 146, 62],
  [166, 68, 72],  [72, 134, 122], [132, 86, 136], [190, 118, 66],
];
function tintRoof(frame: Rgba, rgb: [number, number, number], strength = 0.45): Rgba {
  const out: Rgba = { w: frame.w, h: frame.h, data: new Uint8Array(frame.data) };
  const roofMaxY = Math.round(frame.h * 0.56);
  for (let y = 0; y < roofMaxY; y++) {
    for (let x = 0; x < frame.w; x++) {
      const i = (y * frame.w + x) * 4;
      const a = out.data[i + 3]!;
      if (a < 20) continue;
      const r = out.data[i]!, g = out.data[i + 1]!, b = out.data[i + 2]!;
      if (r > b + 10 && r + g + b > 140) {
        out.data[i] = Math.round(r * (1 - strength) + rgb[0] * strength);
        out.data[i + 1] = Math.round(g * (1 - strength) + rgb[1] * strength);
        out.data[i + 2] = Math.round(b * (1 - strength) + rgb[2] * strength);
      }
    }
  }
  return out;
}

async function render(ts: TileInfo[], pr: Record<string, Rgba>, variant: 0 | 1 | 2 | 3) {
  const snow = variant === 1 || variant === 3;
  const img = blank(W * T, H * T);
  const layer = (l: Layer) => layers[l].forEach((v, i) => { if (v >= 0) blit(img, ts[v]!.img, (i % W) * T, Math.floor(i / W) * T); });
  for (const l of ["Ground", "Water", "Snow"] as const) if (l !== "Snow" || snow) layer(l);
  // เงาตีนหน้าผา & กำแพงหิน (Ambient Occlusion ก่อนวาด Walls)
  for (const fn of [wallTop, CLIFF_CIVIC_W, CLIFF_CIVIC_E, CLIFF_MINE_BACK, CLIFF_LOW, CLIFF_HIGH, CLIFF_BEACH]) {
    for (let x = X0; x < X1; x++) {
      const t = fn(x);
      if (t < 900) drawShadow(img, (x + 0.5) * T, (t + 2.8) * T, T * 0.72, 7);
    }
  }
  for (const l of ["Walls", "Bridge"] as const) layer(l);

  // สุ่ม ground-decals ตามพื้นหญ้าใน preview เหมือนใน TownScene จริง
  const decals = await readImage("public/game/sprites/nature/ground-decals.png").catch(() => null);
  if (decals && !snow) {
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        if (terrain(x, y) !== "grass" || wet(x, y) || layers.Walls[at(x, y)] >= 0 || layers.Bridge[at(x, y)] >= 0) continue;
        const r = rnd(x, y, 505);
        if (r < 0.1) {
          const f = Math.floor(rnd(x, y, 506) * 4);
          blit(img, decals, x * T, y * T, f * T, 0, T, T);
        }
      }
    }
  }

  const sprites: { y: number; draw: () => void }[] = [];
  const load = async (s: string) => (existsSync(`public/game/sprites/buildings/${s}.png`) ? readImage(`public/game/sprites/buildings/${s}.png`) : null);
  for (const l of lots) {
    const k = kindAt(l), b = k ? data.buildings![k]! : null, farm = l.piece === "farm-lane-1", n = farm ? Number(l.name.slice(5)) : 0;
    const bottom = (l.y + l.h) * T;
    if (b || farm) {
      const w = (b?.size[0] ?? 5) * T, x = (l.x + Math.floor((l.w - w / T) / 2)) * T, own = await load(b ? b.sprite : "player-house");
      if (own) {
        const fw = own.w / 4;
        drawShadow(img, x + w / 2, bottom - 4, w * 0.54, 12);
        let spriteFrame: Rgba = blank(fw, own.h);
        blit(spriteFrame, own, 0, 0, variant * fw, 0, fw, own.h);
        if (farm && n >= 1 && n <= 8 && !snow) spriteFrame = tintRoof(spriteFrame, ROOF_TINTS[n - 1]!);
        sprites.push({ y: bottom, draw: () => blit(img, spriteFrame, x + (w - fw) / 2, bottom - own.h) });
      }
    }
  }
  for (const { sprite } of Object.values(STORE)) {
    const s = await load(sprite);
    if (!s) continue;
    let o = blank(s.w / 4, s.h);
    blit(o, s, 0, 0, variant * o.w, 0, o.w, o.h);
    if (sprite === "storage-barn" && !snow) o = tintRoof(o, [74, 58, 52], 0.52);
    pr[sprite] = o;
  }
  for (const d of decor) {
    if (snow && d.k === "parasol") continue;
    const s = pr[d.k];
    if (!s) continue;
    if (/^(tree|pine|palm|barn|coop|windmill|harbor-shack|storage-barn|silo)/.test(d.k)) {
      drawShadow(img, d.x * T, d.y * T - 2, Math.min(48, s.w * 0.38), 10);
    }
    sprites.push({ y: d.y * T, draw: () => blit(img, s, Math.round(d.x * T - s.w / 2), Math.round(d.y * T - s.h)) });
  }
  // สะพานโค้ง #279 ในจัตุรัส (ย่อพอดีความกว้างแม่น้ำ 352×128 px ไม่ล้ำทับบ้าน 2 ฝั่ง)
  const bridgeRaw = await sharp("public/game/sprites/town/bridge-cozy.png").resize(352, 128).ensureAlpha().raw().toBuffer({ resolveWithObject: true }).catch(() => null);
  if (bridgeRaw) {
    const bc: Rgba = { w: bridgeRaw.info.width, h: bridgeRaw.info.height, data: new Uint8Array(bridgeRaw.data) };
    drawShadow(img, 79.5 * T, 61.8 * T, 150, 18);
    sprites.push({ y: 63 * T, draw: () => blit(img, bc, Math.round(79.5 * T - bc.w / 2), Math.round(61.4 * T - bc.h / 2)) });
  }
  // เสาไฟ Hi-Bit Pixel Art (#302: 6 cols × 2 rows, 64×96 px/frame แยกดีไซน์เมือง vs หมู่บ้าน/ท่าเรือ + ฤดูหนาว)
  const lampSprite = await readImage("public/game/sprites/town/streetlamp.png").catch(() => null);
  if (lampSprite) {
    const fw = 64, fh = 96;
    const litIdx = variant === 2 || variant === 3 ? 1 : 0;
    for (const [lx, ly] of lamps) {
      const inVillageOrDock = lx >= 100 || ly >= 80;
      const frame = inVillageOrDock ? (snow ? 6 + litIdx : 8 + litIdx) : (snow ? 4 + litIdx : 0 + litIdx);
      const sx = (frame % 6) * fw;
      const sy = Math.floor(frame / 6) * fh;
      sprites.push({
        y: (ly + 1) * T,
        draw: () => blit(img, lampSprite, Math.round((lx + 0.5) * T - fw / 2), Math.round((ly + 1.5) * T - fh), sx, sy, fw, fh),
      });
    }
  }
  // ผักตัวอย่างทั้ง 8 แปลง (ไม่มีกล่องสี่เหลี่ยมมืดแล้ว)
  const cropSlugs = ["cabbage", "strawberry", "pumpkin", "sweet-corn", "crown-melon", "pineapple", "blueberry", "garlic"];
  for (const h of homes) {
    const cs = await readImage(`public/game/sprites/crops/${cropSlugs[h.n - 1]}-stages.png`).catch(() => null);
    if (!cs) continue;
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < 4; i++) {
        sprites.push({
          y: (h.fy + j + 1) * T,
          draw: () => blit(img, cs, (h.fx + i) * T, (h.fy + j + 1) * T - cs.h, Math.min(3, 1 + ((i + j) % 3)) * T, 0, T, cs.h),
        });
      }
    }
  }
  const coop = await load("coop"), cow = await load("barn");
  for (const h of homes.slice(0, OWNED)) {
    const lv = SHOW_LEVEL[h.n - 1]!;
    const own = (s: Rgba | null, x: number, y: number) => {
      if (s) sprites.push({ y: y * T, draw: () => blit(img, s, x * T - s.w / 8, y * T - s.h, (variant * s.w) / 4, 0, s.w / 4, s.h) });
    };
    if (lv >= 2) { const r = landRect(h, 1); own(coop, r.x + 3, r.y + 5); }
    if (lv >= 4) { const r = landRect(h, 3); own(cow, r.x + 4, r.y + 7); }
  }
  sprites.sort((a, b) => a.y - b.y).forEach((s) => s.draw());
  layer("Above");
  return img;
}

async function out(file: string, img: Rgba, ls: Label[], jpegDoc?: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${img.w}" height="${img.h}">${ls.map((l) => `<text x="${l.x * T}" y="${l.y * T}" font-family="Thonburi, Noto Sans Thai, sans-serif" font-size="${l.size ?? 20}" font-weight="700" text-anchor="middle" fill="${l.color ?? "#fff"}" stroke="#1b1420" stroke-width="5" paint-order="stroke">${l.text.replace(/&/g, "&amp;")}</text>`).join("")}</svg>`;
  const png = await sharp(Buffer.from(img.data), { raw: { width: img.w, height: img.h, channels: 4 } }).composite(ls.length ? [{ input: Buffer.from(svg) }] : []).png().toBuffer();
  await sharp(png).png().toFile(`${INBOX}/${file}`);
  if (jpegDoc) {
    await sharp(png).resize(2400, Math.round((2400 * img.h) / img.w)).jpeg({ quality: 88 }).toFile(`docs/assets/town/${jpegDoc}`);
  }
}

const propsS = await withRealSprites(makeProps(pal), 0);
const day = await render(tiles, propsS, 0);
await out("town-draft.png", day, labels, "map.jpg");
if (!DAY_ONLY) {
  const glow = lamps.map(([x, y]) => [x * T, y * T] as [number, number]);
  await out("town-draft-night.png", lit(await render(tiles, await withRealSprites(makeProps(pal), 2), 2), NIGHT, 0.85, glow), [], "night.jpg");
  const propsW = await withRealSprites(makeProps(palW), 1);
  await out("town-draft-winter.png", await render(winter, propsW, 1), [], "winter.jpg");
  await out("town-draft-winter-night.png", lit(await render(winter, await withRealSprites(makeProps(palW), 3), 3), NIGHT, 0.4, glow), [], "winter-night.jpg");
}
console.log(`✅ Master Map V2 (${DAY_ONLY ? "Base Day Only" : "Full Seasons + Light"}): ${PIECES.map((p) => `${p.name} ${p.w}×${p.h}`).join(" · ")} · town.world`);
