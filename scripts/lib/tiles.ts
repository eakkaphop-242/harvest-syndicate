/**
 * สร้าง tile พื้นจาก palette (ไม่ใช้ AI) — ทุกลายเป็นฟังก์ชันที่วนซ้ำทุก 32 px จึงต่อกันไร้รอยเสมอ
 * - พื้นเดี่ยว: หญ้า ดิน ทางเดิน ทราย (3 ลายต่อชนิด ขอบ 3 px เหมือนกันทุกลาย สลับกันได้)
 * - ดินพรวน / ดินพรวนเปียก (ช่องเดี่ยว มีขอบ วางบนเลเยอร์ทับพื้น)
 * - ดินใส่ปุ๋ย (แห้ง/เปียก) = ดินพรวนเดิม + เศษปุ๋ยหมักโรยบนสันร่อง
 * - น้ำตื้น / ทะเลลึก (ขยับ 4 เฟรม)
 * - ขอบต่อ (autotile แบบมุม 4 มุม = 16 แบบต่อคู่) ส่งออกเป็น wangset ของ Tiled → ระบายพื้นด้วยแปรง Terrain ได้เลย
 */
import type { Rgba, Rgb } from "./pixelize.js";

export const T = 32;
export const FRAMES = 4;
export const FRAME_MS = 250;
export const TERRAINS = ["grass", "dirt", "path", "sand", "shallow", "sea"] as const;
export type Terrain = (typeof TERRAINS)[number];
/** [บน, ล่าง] — คู่ที่มีขอบต่อ · คู่อื่นห้ามติดกันในแมพ (ให้มีพื้นอื่นคั่น) */
export const PAIRS: [Terrain, Terrain][] = [
  ["grass", "dirt"],
  ["grass", "path"],
  ["grass", "sand"],
  ["sand", "shallow"],
  ["shallow", "sea"],
];
/** คู่ที่เพิ่มทีหลัง ต่อท้าย tileset (เลขช่องเดิมไม่เลื่อน) — ตลิ่งแม่น้ำ: หญ้าติดน้ำตื้นตรง ๆ (มติน้ำ 2026-12-11) */
export const RIVER_PAIRS: [Terrain, Terrain][] = [["grass", "shallow"]];
/** คู่เพิ่มเติมท้าย tileset (ไม่เลื่อน GID เดิม 0..480): ทางเดินดินชนทางหิน/ทรายชายหาด */
export const EXTRA_PAIRS: [Terrain, Terrain][] = [
  ["dirt", "path"],
  ["dirt", "sand"],
];
export const ALL_PAIRS: [Terrain, Terrain][] = [...PAIRS, ...RIVER_PAIRS, ...EXTRA_PAIRS];
const WATER: ReadonlySet<string> = new Set(["shallow", "sea"]);
export const VARIANTS = 3;
/** ลายหญ้าเพิ่ม (grass-3 …) ต่อท้าย tileset — ยิ่งหลายลาย ยิ่งไม่เห็นตาราง */
export const MORE_GRASS = 5;
/** ดอกไม้เล็กในหญ้าลายที่ 2 (สีนอก palette ที่ยอมให้มี) */
export const EXTRA_COLORS: Rgb[] = [
  [244, 240, 222],
  [240, 200, 84],
];

export type Ramp = Rgb[];
export type GroundPalette = Record<string, Ramp>;

export const SEASONS = ["spring", "summer", "fall", "winter"] as const;
export type Season = (typeof SEASONS)[number];
type GroundJson = { materials: Record<string, string[]>; seasons?: Partial<Record<Season, Record<string, string[]>>> };

/** palette ของฤดู = materials (ใบไม้ผลิ) ทับด้วย seasons[ฤดู] เฉพาะวัสดุที่เปลี่ยน → ทุกฤดูได้ช่องเลขเดียวกัน สลับภาพได้เลย */
export function parseGround(json: GroundJson, season: Season = "spring"): GroundPalette {
  const out: GroundPalette = {};
  const merged = { ...json.materials, ...(json.seasons?.[season] ?? {}) };
  for (const [k, list] of Object.entries(merged)) {
    out[k] = list.map((h) => {
      const m = /^#?([0-9a-f]{6})$/i.exec(h.trim());
      if (!m) throw new Error(`สีไม่ถูกต้อง ${k}: ${h}`);
      const n = parseInt(m[1], 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as Rgb;
    });
    if (out[k].length !== 5) throw new Error(`${k} ต้องมี 5 สี (มืด → สว่าง)`);
  }
  for (const k of [...TERRAINS, "tilled", "wet", "rock", "stone", "canal", "compost", "wood", "plaza", "snow", "canopy"]) if (!out[k]) throw new Error(`ground.json ขาดวัสดุ ${k}`);
  return out;
}

// ---------- noise ที่วนซ้ำทุก 32 px ----------
const wrap = (v: number, p: number) => ((v % p) + p) % p;
function hash(x: number, y: number, s: number) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const ph = (x: number, y: number, s: number) => hash(wrap(x, T), wrap(y, T), s);
function vnoise(x: number, y: number, cells: number, s: number) {
  const cs = T / cells;
  const gx = x / cs, gy = y / cs;
  const x0 = Math.floor(gx), y0 = Math.floor(gy);
  const fx = gx - x0, fy = gy - y0;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const h = (i: number, j: number) => hash(wrap(i, cells), wrap(j, cells), s);
  const a = h(x0, y0), b = h(x0 + 1, y0), c = h(x0, y0 + 1), d = h(x0 + 1, y0 + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
const fbm = (x: number, y: number, s: number) =>
  vnoise(x, y, 4, s) * 0.55 + vnoise(x, y, 8, s + 1) * 0.3 + vnoise(x, y, 16, s + 2) * 0.15;
const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];
const bayer = (x: number, y: number) => (BAYER[wrap(y, 4)][wrap(x, 4)] + 0.5) / 16 - 0.5;
const step3 = (t: number, a: number, b: number) => (t < a ? 1 : t < b ? 2 : 3);

/** ผลของ 1 พิกเซล: เลขเฉด (0 มืด … 4 สว่าง) ใน ramp ของวัสดุ หรือสีตรง */
type Px = number | Rgb;
/** ลายในช่วงนี้จากขอบเหมือนกันทุก variant */
const SAFE = 3;
const inner = (x: number, y: number) => {
  const lx = wrap(x, T), ly = wrap(y, T);
  return lx >= SAFE && lx < T - SAFE && ly >= SAFE && ly < T - SAFE;
};

function grass(x: number, y: number, v: number): Px {
  if (v === 1 && inner(x, y) && inner(x, y - 1)) {
    const fl = (yy: number) => ph(x, yy, 301) < 0.01;
    if (fl(y)) return EXTRA_COLORS[ph(x, y, 302) < 0.5 ? 0 : 1];
    if (fl(y - 1)) return 1;
  }
  if (v === 2 && inner(x, y) && inner(x, y + 2)) {
    // กอหญ้ารก
    const tuft = (xx: number, yy: number) => ph(xx, yy, 311) < 0.012;
    if (tuft(x, y) || tuft(x - 1, y + 1) || tuft(x + 1, y + 1)) return 4;
    if (tuft(x, y - 1) || tuft(x - 1, y) || tuft(x + 1, y)) return 3;
    if (tuft(x, y - 2) || tuft(x - 1, y - 1) || tuft(x + 1, y - 1)) return 0;
  }
  // พื้นสีเดียว + ใบหญ้าสั้น ๆ กระจาย — ห้ามมีปื้นเข้ม/อ่อนก้อนใหญ่ เพราะจะเห็นซ้ำเป็นตารางเมื่อปูทั้งผืน
  // ใบที่อยู่ในช่องทั้งใบเปลี่ยนที่ตาม variant · ใบใกล้ขอบเหมือนกันทุก variant ช่องข้าง ๆ จึงต่อกันได้
  const own = (xx: number, yy: number) => inner(xx - 1, yy - 1) && inner(xx + 1, yy + 2);
  const at = (xx: number, yy: number) => { const o = own(xx, yy); return ph(xx, yy, o ? 401 + v * 17 : 21) < 0.028 ? (ph(xx, yy, 23) < 0.6 ? 1 : 3) : 0; };
  for (const [dx, dy, kind, shade] of BLADES) if (at(x - dx, y - dy) === kind) return shade;
  // ลายหญ้าอ่อน/เข้มสลับละมุนภายในกรอบ SAFE ไม่ให้เป็นสีแบน
  if (inner(x, y)) {
    const m = fbm(x, y, 307 + v * 13) + bayer(x, y) * 0.08;
    if (v >= 3 && m > 0.62) return 3;
    if (v >= 5 && m < 0.34) return 1;
    if (m > 0.68) return 3;
    if (m < 0.28) return 1;
  }
  return 2;
}
/** รูปใบหญ้า [x, y จากโคน, แบบ, เฉด] — แบบ 1 = ใบสว่างมีเงา · แบบ 2 = รอยเข้มรูปตัว v */
const BLADES: [number, number, 1 | 2, number][] = [[0, 0, 1, 3], [0, 1, 1, 3], [1, 1, 1, 1], [-1, 0, 2, 1], [0, 1, 2, 1], [1, 0, 2, 1]];

function dirt(x: number, y: number, v: number): Px {
  const p = v > 0 && inner(x, y) && inner(x, y - 1) ? 0.025 + 0.015 * v : 0.016;
  const peb = (yy: number) => ph(x, yy, 41 + (inner(x, yy) ? v : 0) * 7) < p;
  if (peb(y)) return 4;
  if (peb(y - 1)) return 0;
  return step3(fbm(x, y, 43) + bayer(x, y) * 0.16, 0.36, 0.64);
}

/** แผ่นหินทางเดิน: จุดกระจายสม่ำเสมอ (สุ่มล้วนทำให้เกิดแผ่นสามเหลี่ยมยาวเห็นซ้ำชัด) */
const PATH_STONES: [number, number][] = [[4, 3], [15, 8], [26, 1], [6, 14], [17, 19], [27, 12], [5, 25], [15, 30], [26, 23]];
function pathNear(x: number, y: number) {
  let d1 = 1e9, d2 = 1e9, id = 0;
  PATH_STONES.forEach(([px, py], i) => {
    let dx = Math.abs(wrap(x, T) - px), dy = Math.abs(wrap(y, T) - py);
    dx = Math.min(dx, T - dx);
    dy = Math.min(dy, T - dy);
    const d = Math.hypot(dx, dy);
    if (d < d1) { d2 = d1; d1 = d; id = i; } else if (d < d2) d2 = d;
  });
  return { id, gap: d2 - d1 < 1.3 };
}
const pathCell = (x: number, y: number) => pathNear(x, y).gap;
function path(x: number, y: number, v: number): Px {
  if (pathCell(x, y)) return 0;
  if (pathCell(x, y - 1)) return 4;
  if (pathCell(x, y + 1)) return 1;
  if (v > 0 && inner(x, y) && ph(x, y, 55 + v) < 0.03) return 1;
  return step3(fbm(x, y, 53) + bayer(x, y) * 0.12 + (hash(pathNear(x, y).id, 0, 57) - 0.5) * 0.3, 0.36, 0.58);
}

function sand(x: number, y: number, v: number): Px {
  const r = ph(x, y, inner(x, y) ? 61 + v : 61);
  if (r < 0.025) return 1;
  if (r > 0.985) return 4;
  return step3(fbm(x, y, 63) + bayer(x, y) * 0.16, 0.4, 0.62);
}

/** น้ำ: คลื่นเส้นแนวนอนนุ่มนวล ขยับ 8 px/เฟรม → 4 เฟรมวนครบ 32 px พอดี (ไม่เป็นตาราง 32×32) */
function water(x: number, y: number, f: number, seed: number, deep: boolean): Px {
  const a = vnoise(x - f * 8, y * 2, 4, seed), b = vnoise(x + f * 8, y * 2 + 11, 4, seed + 9);
  const t = (a + b) / 2;
  const line = ph(Math.floor(wrap(x - f * 8, T) / 8), y, seed + 5) < (deep ? 0.045 : 0.07);
  if (wrap(x + y * 3, 8) < 5 && line && t > 0.48) return deep ? 4 : 3;
  const s = step3(t + bayer(x, y) * 0.06, 0.42, 0.64);
  return deep ? Math.max(0, s - 1 + (t > 0.6 ? 1 : 0)) : s;
}

/** น้ำคลอง: นิ่งกว่าแม่น้ำ สีเข้มอมเขียว คลื่นเส้นนอนบาง ๆ + ประกายแสงกะพริบเป็นจุด */
function canalWater(x: number, y: number, f: number): number {
  const a = vnoise(x - f * 8, y * 2, 4, 191), b = vnoise(x + f * 8, y * 2 + 7, 4, 193);
  const t = (a + b) / 2;
  const line = (yy: number) => ph(Math.floor(wrap(x - f * 8, T) / 8), yy, 195) < 0.07;
  if (wrap(x + y * 3, 8) < 5 && line(y)) return t > 0.55 ? 4 : 3;
  return t + bayer(x, y) * 0.1 < 0.42 ? 1 : 2;
}

export function texture(m: Terrain, x: number, y: number, v: number, f: number): Px {
  switch (m) {
    case "grass": return grass(x, y, v);
    case "dirt": return dirt(x, y, v);
    case "path": return path(x, y, v);
    case "sand": return sand(x, y, v);
    case "shallow": return water(x, y, f, 71, false);
    case "sea": return water(x, y, f, 81, true);
  }
}

// ---------- ประกอบภาพ ----------
export function blank(w: number, h: number): Rgba {
  return { w, h, data: new Uint8Array(w * h * 4) };
}
function put(img: Rgba, x: number, y: number, c: Rgb, a = 255) {
  const i = (y * img.w + x) * 4;
  img.data[i] = c[0]; img.data[i + 1] = c[1]; img.data[i + 2] = c[2]; img.data[i + 3] = a;
}
const color = (pal: GroundPalette, m: string, p: Px): Rgb => (typeof p === "number" ? pal[m][p] : p);

export function pureTile(pal: GroundPalette, m: Terrain, v: number, f: number): Rgba {
  const img = blank(T, T);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) put(img, x, y, color(pal, m, texture(m, x, y, v, f)));
  return img;
}

/** ดินพรวน: ร่องแนวนอนทุก 8 px แสงจากด้านบน · ขอบ 1 px มุมโปร่ง (วางบนเลเยอร์ทับพื้น) */
export function soilTile(pal: GroundPalette, wet: boolean): Rgba {
  const ramp = pal[wet ? "wet" : "tilled"];
  const img = blank(T, T);
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const edgeX = x === 0 || x === T - 1, edgeY = y === 0 || y === T - 1;
      if (edgeX && edgeY) continue;
      let s: number;
      if (edgeX || y === T - 1) s = 0;
      else if (y === 0) s = 1;
      else {
        const r = (y + 4) % 8;
        s = r === 0 ? 0 : r === 1 ? 1 : r <= 3 ? 3 : r <= 5 ? 2 : 1;
        const n = ph(x, y, wet ? 91 : 93);
        if (r >= 2 && r <= 5 && n < 0.08) s = 4;
        else if (n > 0.93) s = Math.max(0, s - 1);
        if (r === 2 && x % 2 === 0) s = 4;
      }
      put(img, x, y, ramp[s]);
    }
  return img;
}

/** เศษปุ๋ยหมัก [x, y, เฉด] มุมซ้ายบนของก้อน 2×2 — กระจายถึงขอบช่อง เพราะกลางช่องโดนต้นผักบัง */
const COMPOST_BITS: [number, number, number][] = [
  [3, 5, 3], [8, 8, 2], [17, 6, 2], [20, 3, 3], [27, 7, 3],
  [5, 14, 2], [11, 16, 3], [24, 13, 2], [28, 16, 3],
  [2, 21, 3], [9, 24, 2], [14, 20, 3], [21, 23, 3], [26, 26, 2], [5, 27, 3],
];
/** ดินใส่ปุ๋ย: ดินพรวนแห้ง/เปียก + เศษฟางและใบไม้ (มีเงาใต้ก้อน อ่านออกทั้งบนดินแห้งและเปียก) */
export function fertilizedTile(pal: GroundPalette, wet: boolean): Rgba {
  const img = soilTile(pal, wet);
  const c = pal.compost;
  for (const [x, y, s] of COMPOST_BITS) {
    put(img, x, y, c[s + 1]);
    put(img, x + 1, y, c[s]);
    put(img, x, y + 1, c[s]);
    put(img, x + 1, y + 1, c[1]);
    put(img, x, y + 2, c[0]);
    put(img, x + 1, y + 2, c[0]);
  }
  return img;
}

type Corners = [number, number, number, number]; // tl tr br bl, 1 = พื้นบน
const RIM: Record<string, { rimA?: [number, number]; foam?: number; lip?: number; dither?: number; tide?: number }> = {
  "grass/dirt": { rimA: [0.055, 1], lip: 0.05, dither: 0.06 },
  "grass/path": { rimA: [0.045, 0], lip: 0.07 },
  "grass/sand": { rimA: [0.045, 0], lip: 0.06, dither: 0.05 },
  "sand/shallow": { rimA: [0.09, 1], foam: 0.07, tide: 0.035 },
  "shallow/sea": { dither: 0.18 },
  "grass/shallow": { rimA: [0.05, 0], foam: 0.045, tide: 0.03, lip: 0.07 },
  "dirt/path": { rimA: [0.04, 0], lip: 0.05 },
  "dirt/sand": { dither: 0.12 },
};

/** ค่าเส้นขอบ (ต่อเนื่องข้ามช่อง เพราะมุมที่ใช้ร่วมกันมีค่าเดียวกัน และ noise วนทุก 32 px) */
export function field(c: Corners, x: number, y: number, frame = 0, tide = 0) {
  const u = (x + 0.5) / T, v = (y + 0.5) / T;
  const top = c[0] + (c[1] - c[0]) * u, bot = c[3] + (c[2] - c[3]) * u;
  const g = top + (bot - top) * v + (fbm(x, y, 99) - 0.5) * 0.5 + tide * Math.sin((2 * Math.PI * frame) / FRAMES);
  const dfdy = bot - top;
  return { g, dfdy };
}

export function edgeTile(pal: GroundPalette, a: Terrain, b: Terrain, c: Corners, f: number): Rgba {
  const r = RIM[`${a}/${b}`];
  const img = blank(T, T);
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const { g, dfdy } = field(c, x, y, f, r.tide ?? 0);
      const d = r.dither ? bayer(x, y) * r.dither : 0;
      let col: Rgb;
      if (g + d >= 0.5) {
        col = r.rimA && g < 0.5 + r.rimA[0] ? pal[a][r.rimA[1]] : color(pal, a, texture(a, x, y, 0, f));
      } else if (r.foam && g > 0.5 - r.foam) col = pal.shallow[4];
      else if (r.lip && dfdy < 0 && g > 0.5 - r.lip) col = pal[b][0];
      else col = color(pal, b, texture(b, x, y, 0, f));
      put(img, x, y, col);
    }
  return img;
}

// ---------- ขอบคลองหิน ----------
const COPING = 5, CANAL_WALL = 9, CANAL_SHADE = 5, WEST_SHADE = 3;
/**
 * คลองในเมือง (วางเลเยอร์ทับพื้น ฝั่งบกโปร่ง → ใช้กับพื้นอะไรก็ได้): มุมฉาก แนวตัดกลางช่อง (ต่อข้ามช่องตรงเป๊ะ) · แสงจากบนซ้าย
 * ฝั่งเหนือ: เห็นผนังอิฐลงไปหาน้ำ + เส้นระดับน้ำ + เงาผนังบนน้ำ · ฝั่งตะวันตก: เงาบาง ๆ · ฝั่งใต้/ตะวันออก: เห็นแค่สันหิน
 */
/** ขอบท่าหินติดทะเล = ขอบคลองเดิม แต่น้ำเป็นลาย/สีทะเล ต่อกับพื้น `sea` ได้พอดี */
export const quayTile = (pal: GroundPalette, c: Corners, f: number) => canalTile({ ...pal, canal: pal.sea }, c, f, (x, y) => texture("sea", x, y, 0, f) as number);

export function canalTile(pal: GroundPalette, c: Corners, f: number, waterAt = (x: number, y: number) => canalWater(x, y, f)): Rgba {
  const img = blank(T, T), H = T / 2;
  const land = (x: number, y: number) => c[y < H ? (x < H ? 0 : 1) : x < H ? 3 : 2] === 1;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < T && y < T;
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      if (land(x, y)) {
        let d = 99; // ระยะถึงขอบน้ำ
        for (let oy = -COPING; oy <= COPING; oy++)
          for (let ox = -COPING; ox <= COPING; ox++)
            if (inside(x + ox, y + oy) && !land(x + ox, y + oy)) d = Math.min(d, Math.max(Math.abs(ox), Math.abs(oy)));
        if (d > COPING) continue;
        // รอยต่อแผ่นหินตั้งฉากกับแนวขอบ
        const vertical = [-COPING, COPING].some((o) => inside(x + o, y) && !land(x + o, y));
        const joint = wrap(vertical ? y : x, 16) === 7;
        put(img, x, y, pal.stone[d === COPING ? 0 : joint ? 1 : d === 1 ? 4 : 3]);
        continue;
      }
      let up = 99, west = 99;
      for (let k = 1; k <= CANAL_WALL + CANAL_SHADE; k++) if (inside(x, y - k) && land(x, y - k)) { up = k; break; }
      for (let k = 1; k <= WEST_SHADE; k++) if (inside(x - k, y) && land(x - k, y)) { west = k; break; }
      if (up <= CANAL_WALL) {
        const s = up === 1 ? 0 : brickShade(x, y - H);
        put(img, x, y, pal.stone[Math.max(0, up >= CANAL_WALL - 2 || west <= WEST_SHADE ? s - 2 : s - 1)]);
      } else if (up === CANAL_WALL + 1) {
        put(img, x, y, pal.canal[ph(x - f * 8, 0, 197) < 0.45 ? 4 : 3]); // เส้นระดับน้ำกระเพื่อม
      } else {
        const s = waterAt(x, y);
        const dark = up < 99 || west < 99;
        put(img, x, y, pal.canal[dark ? Math.max(0, Math.min(s, 2) - 1) : s]);
      }
    }
  return img;
}

// ---------- น้ำตก (มติน้ำ 2026-12-11: สคริปต์สร้าง ขยับ 4 เฟรม สีตามฤดูจาก ramp น้ำตื้น) ----------
export const WATERFALL_PARTS = ["top", "body", "foam"] as const;
/** สายน้ำตก: ทุกคอลัมน์มีเฟสสุ่มของตัวเอง ไหลลง 8 px/เฟรม → 4 เฟรมวนครบ 32 px · ต่อกันได้ทั้งแนวตั้งและแนวนอน */
function fallShade(x: number, y: number, f: number): number {
  const c = ph(x, 0, 131), c2 = ph(x >> 1, 3, 137);
  const phase = wrap(y - f * 8 + Math.floor(c * T), T);
  const base = c2 < 0.33 ? 1 : c2 < 0.75 ? 2 : 3;
  if (phase < 3) return 4; // หัวสายน้ำสว่าง
  if (phase < 10) return Math.min(4, base + 1);
  return base;
}
export function waterfallTile(pal: GroundPalette, part: (typeof WATERFALL_PARTS)[number], f: number, water: "shallow" | "canal" = "shallow"): Rgba {
  const ramp = pal[water];
  const flat = (x: number, y: number) => (water === "canal" ? canalWater(x, y, f) : (texture("shallow", x, y, 0, f) as number));
  const img = blank(T, T);
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      let s = fallShade(x, y, f);
      if (part === "top") {
        // ครึ่งบน: น้ำตื้นไหลเข้าหาขอบ · เส้นสันน้ำสว่าง · ครึ่งล่าง: เริ่มตกพร้อมละอองขอบข้าง
        if (y < 12) s = flat(x, y);
        else if (y < 15) s = x === 0 || x === T - 1 ? 2 : 4;
        else if (y === 15) s = 0;
        else if (x === 0 || x === T - 1) s = Math.max(0, s - 1);
      } else if (part === "foam") {
        // ครึ่งล่าง: ฟองกระแทกหนานุ่ม + ละอองน้ำกระจายเข้าสู่น้ำตื้น (ไม่มีขอบตัดแข็ง)
        const k = Math.max(0, 1 - Math.abs(y - 13) / 13);
        const n = fbm(x + f * 8, y - f * 8, 141) + bayer(x, y) * 0.24;
        if (y >= 4 && n > 0.94 - k * 0.72) s = 4;
        else if (y >= 6 && n > 0.84 - k * 0.56) s = 3;
        else if (y >= 11) s = flat(x, y);
      } else if (x === 0 || x === T - 1) {
        s = Math.max(0, s - 1);
      }
      put(img, x, y, ramp[s]);
    }
  return img;
}

// ---------- หน้าผา / กำแพงหิน / บันได (มติผังเมืองสองระดับ 2026-12-14) ----------
// วางเลเยอร์ทับพื้น (มีส่วนโปร่ง): แถวบนสุด = top → body ×n → base · ปลายซ้าย/ขวาใช้ l/r · edge-* = ขอบลานบนด้านที่ไม่เห็นผนัง
export const LEVEL_KINDS = ["cliff", "wall"] as const;
export type LevelKind = (typeof LEVEL_KINDS)[number];
export const FACE_ROWS = ["top", "body", "base"] as const;
export const FACE_COLS = ["l", "m", "r"] as const;
/** in* = มุมเว้า (ลานบนหักมุม) */
export const EDGE_PARTS = ["n", "w", "e", "nw", "ne", "inw", "ine"] as const;
type FaceRow = (typeof FACE_ROWS)[number];
type FaceCol = (typeof FACE_COLS)[number];
/** ขอบบนของผนัง (ตรงกับสันน้ำตก y=12) และขอบล่าง */
const LIP_Y = 12, FOOT_Y = 22;

const ROCKS: [number, number][] = [[4, 5], [15, 3], [26, 7], [9, 15], [21, 16], [31, 18], [3, 25], [14, 27], [25, 27]];
/** ก้อนหิน: แต่ละก้อนเฉดของตัวเอง ขอบบนสว่าง ร่องมืด */
function rockShade(x: number, y: number): number {
  const near = (yy: number) => {
    let d1 = 1e9, d2 = 1e9, id = 0;
    ROCKS.forEach(([px, py], i) => {
      let dx = Math.abs(wrap(x, T) - px), dy = Math.abs(wrap(yy, T) - py);
      dx = Math.min(dx, T - dx); dy = Math.min(dy, T - dy);
      const d = Math.hypot(dx, dy * 1.25);
      if (d < d1) { d2 = d1; d1 = d; id = i; } else if (d < d2) d2 = d;
    });
    return { id, crack: d2 - d1 < 1.5 };
  };
  const c = near(y);
  if (c.crack) return 0;
  if (near(y - 1).crack) return 4;
  if (near(y + 1).crack || near(y + 2).crack) return 1;
  return fbm(x, y, 151) + bayer(x, y) * 0.2 + (hash(c.id, 0, 153) - 0.5) * 0.3 > 0.5 ? 3 : 2;
}
/** อิฐหินสกัด: แถวสูง 8 px สลับครึ่งก้อน */
function brickShade(x: number, y: number): number {
  const row = Math.floor(wrap(y, T) / 8), ly = wrap(y, 8), sx = wrap(x + (row % 2) * 8, T), lx = sx % 16;
  if (ly === 7 || lx === 15) return 0;
  if (ly === 0) return 4;
  if (ly === 6 || lx === 14) return 1;
  return hash(Math.floor(sx / 16), row, 161) + (ph(x, y, 163) - 0.5) * 0.35 > 0.5 ? 3 : 2;
}
const wobble = (kind: LevelKind, k: number, s: number, amp: number) => (kind === "wall" ? 0 : Math.round((vnoise(k, 0, 8, s) - 0.5) * 2 * amp));
/** ความหนาขอบข้าง ใช้ร่วมกันทั้งผนังและขอบลานบน → เส้นต่อกัน */
const sideInset = (kind: LevelKind, y: number) => 2 + wobble(kind, y, 171, 1);

export function faceTile(pal: GroundPalette, kind: LevelKind, row: FaceRow, col: FaceCol): Rgba {
  const img = blank(T, T);
  const body = pal[kind === "cliff" ? "rock" : "stone"], lip = kind === "cliff" ? pal.grass : pal.stone;
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const inset = sideInset(kind, y);
      const dl = col === "l" ? x - inset : 99, dr = col === "r" ? T - 1 - x - inset : 99;
      if (dl < 0 || dr < 0) continue;
      const top = LIP_Y + wobble(kind, x, 173, 2), foot = FOOT_Y + wobble(kind, x, 175, 2);
      const hang = kind === "cliff" ? 3 + Math.round((vnoise(x, 0, 8, 179) + 0.2) * 2) : 2;
      if (row === "top" && y < top) {
        // ลานบนโผล่จากเลเยอร์พื้น · หน้าผาใส่ขอบหญ้าหนานุ่มย้อยคลุมสัน
        if (dl < 2 || dr < 2) put(img, x, y, dl === 0 || dr === 0 ? body[0] : lip[4]);
        else if (y >= top - (kind === "cliff" ? 4 : 2)) put(img, x, y, lip[kind === "wall" && y === top - 1 ? 3 : y === top - 1 ? 3 : 4]);
        continue;
      }
      if (row === "top" && y < top + hang) {
        put(img, x, y, lip[y === top + hang - 1 ? 0 : y === top + hang - 2 ? 1 : 2]);
        continue;
      }
      if (row === "base" && y >= foot) {
        if (y === foot) put(img, x, y, body[0]); // เท้าผนัง แล้วปล่อยพื้นล่างโผล่
        continue;
      }
      let s = kind === "cliff" ? rockShade(x, y) : brickShade(x, y);
      if (row === "top" && y < top + 5) s = Math.max(0, s - 1); // เงาใต้สัน
      if (row === "base" && y > foot - 4) s = Math.max(0, s - 1);
      if (dl === 0 || dr === 0) s = 0;
      else if (dl === 1) s = Math.min(4, s + 1);
      else if (dr <= 2) s = Math.max(0, s - 1);
      put(img, x, y, body[s]);
    }
  return img;
}

/** ขอบลานบนด้านเหนือ/ข้าง: เส้นเข้ม 1 px + สันสว่าง 1 px (วางทับพื้นของลานบน) */
export function levelEdgeTile(pal: GroundPalette, kind: LevelKind, part: (typeof EDGE_PARTS)[number]): Rgba {
  const img = blank(T, T);
  const dark = pal[kind === "cliff" ? "rock" : "stone"][0], light = (kind === "cliff" ? pal.grass : pal.stone)[4];
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const ix = sideInset(kind, y), iy = sideInset(kind, x);
      const dw = x - ix, de = T - 1 - x - ix, dn = y - iy;
      let d = 99;
      if (part === "n") d = dn;
      else if (part === "w") d = dw;
      else if (part === "e") d = de;
      else if (part === "nw") d = Math.min(dn, dw);
      else if (part === "ne") d = Math.min(dn, de);
      else if (part === "inw") d = Math.max(dn, dw);
      else d = Math.max(dn, de);
      if (d === 0) put(img, x, y, dark);
      else if (d === 1) put(img, x, y, light);
    }
  return img;
}

/** บันไดหินขึ้นทิศเหนือ: ขั้นละ 8 px · l/r มีราวหินข้าง · กว้างได้ไม่จำกัด (m ต่อกัน) */
export function stairTile(pal: GroundPalette, row: FaceRow, col: FaceCol): Rgba {
  const img = blank(T, T), r = pal.stone;
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const side = col === "l" ? x : col === "r" ? T - 1 - x : 99;
      const rail = side < 6;
      if (row === "top" && y < (rail ? LIP_Y - 6 : LIP_Y - 2)) continue;
      if (row === "base" && y >= (rail ? FOOT_Y + 4 : FOOT_Y + 2)) continue;
      let s: number;
      if (rail) {
        s = side === 0 || side === 5 ? 0 : side === 1 ? 4 : 3;
        if ((row === "top" && y === LIP_Y - 6) || (row === "base" && y === FOOT_Y + 3)) s = 0;
        else if (wrap(y, 16) === 15) s = 1;
      } else {
        const k = wrap(y, 8); // 0–4 ลูกนอน (สว่าง) · 5–7 ลูกตั้ง (เงา)
        s = k <= 3 ? (ph(x, y, 181) < 0.12 ? 3 : 4) : k === 4 ? 3 : k === 7 ? 0 : 1;
        if (side === 6 && k <= 4) s = 2; // เงาราว
        if (row === "base" && y === FOOT_Y + 1) s = 0;
      }
      put(img, x, y, r[s]);
    }
  return img;
}

// ---------- สะพานหิน / บันไดข้าง / ท่าเรือไม้ / เสาไฟ (ผังเมืองแบบ A · 2026-12-14) ----------
export const DECK_PARTS = ["n", "m", "s"] as const;
export const ARCH_PARTS = ["l", "m", "r"] as const;
/** ราวสะพาน (px จากขอบบนของแถว n / จากขอบล่างของแถว s) — แมพใช้เป็นแนวชนของชั้น 1 */
export const PARAPET = { n: 7, s: 9 };

/** ราวหินแถวบน/ล่างของพื้นสะพาน — คืนเฉด หรือ -1 = ไม่ใช่ราว */
function parapet(part: (typeof DECK_PARTS)[number], y: number): number {
  if (part === "n" && y < PARAPET.n) return [0, 4, 4, 3, 3, 1, 0][y];
  const k = y - (T - PARAPET.s);
  if (part === "s" && k >= 0) return [0, 4, 4, 3, 0, 2, 2, 1, 1][k];
  return -1;
}
/** พื้นสะพานแนวตะวันออก-ตะวันตก: แผ่นหินขวางทางเดิน + ราวเหนือ/ใต้ */
export function bridgeDeckTile(pal: GroundPalette, part: (typeof DECK_PARTS)[number]): Rgba {
  const img = blank(T, T);
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      let s = parapet(part, y);
      if (s < 0) {
        s = brickShade(y, x);
        if (s === 0) s = 1; // ร่องตื้นกว่าผนัง
        if (part === "n" && y < PARAPET.n + 2) s = Math.max(0, s - 1); // เงาราว
      } else if (wrap(x, 16) === 15 && s > 1) s--;
      put(img, x, y, pal.stone[s]);
    }
  return img;
}
/** ด้านใต้ของสะพาน (แถวถัดจากพื้นสะพาน): pier = ตอม่อทึบ · arch l/m/r = ช่องโค้ง (โปร่ง เห็นน้ำ/ทางลอด มีเงาใต้สะพาน) */
export function bridgeFaceTile(pal: GroundPalette, part: "pier" | (typeof ARCH_PARTS)[number]): Rgba {
  const img = blank(T, T), FOOT = 27;
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      let s = Math.max(0, brickShade(x, y) - (y < 3 ? 1 : 0));
      if (part !== "pier") {
        const ax = part === "m" ? 0 : (part === "l" ? T - 0.5 - x : x + 0.5) / 27;
        const d = Math.hypot(ax, (T - y) / 23);
        if (d < 1) {
          const under = y - (T - 23 * Math.sqrt(Math.max(0, 1 - ax * ax)));
          if (bayer(x, y) + 0.5 > under / 16) put(img, x, y, pal.stone[0]); // เงาใต้โค้ง จางลงเป็นจุด
          continue;
        }
        if (d < 1.06) s = 0;
        else if (d < 1.3) s = wrap(Math.floor(Math.atan2(T - y, part === "r" ? x : T - x) * 9), 2) ? 3 : 4; // หินโค้ง
      }
      if (y > FOOT) continue;
      if (y === FOOT) s = 0;
      put(img, x, y, pal.stone[s]);
    }
  return img;
}
/** สะพานไม้เรียบ/โค้ง: แผ่นไม้ + ราวไม้ (ใช้กับสะพานแม่น้ำ/ท่าเรือ) */
export function woodBridgeDeckTile(pal: GroundPalette, part: (typeof DECK_PARTS)[number]): Rgba {
  const img = blank(T, T);
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      let s = parapet(part, y);
      if (s < 0) {
        s = wrap(x, 8) === 7 ? 0 : wrap(x, 8) === 0 ? 4 : ph(Math.floor(x / 8), y, 223) < 0.25 ? 2 : 3;
        if (part === "n" && y < PARAPET.n + 2) s = Math.max(0, s - 1);
      } else if (wrap(x, 16) === 15 && s > 1) s--;
      put(img, x, y, pal.wood[s]);
    }
  return img;
}
export function woodBridgeFaceTile(pal: GroundPalette, part: "pier" | (typeof ARCH_PARTS)[number]): Rgba {
  const img = blank(T, T), FOOT = 27;
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      let s = Math.max(0, (wrap(x, 8) === 7 ? 0 : 2) - (y < 3 ? 1 : 0));
      if (part !== "pier") {
        const ax = part === "m" ? 0 : (part === "l" ? T - 0.5 - x : x + 0.5) / 27;
        const d = Math.hypot(ax, (T - y) / 23);
        if (d < 1) {
          const under = y - (T - 23 * Math.sqrt(Math.max(0, 1 - ax * ax)));
          if (bayer(x, y) + 0.5 > under / 16) put(img, x, y, pal.wood[0]);
          continue;
        }
        if (d < 1.06) s = 0;
        else if (d < 1.3) s = 3;
      }
      if (y > FOOT) continue;
      if (y === FOOT) s = 0;
      put(img, x, y, pal.wood[s]);
    }
  return img;
}

const mirror = (img: Rgba): Rgba => {
  const out = blank(img.w, img.h);
  for (let y = 0; y < img.h; y++)
    for (let x = 0; x < img.w; x++) out.data.set(img.data.subarray((y * img.w + x) * 4, (y * img.w + x) * 4 + 4), (y * img.w + img.w - 1 - x) * 4);
  return out;
};
/**
 * บันไดข้าง 2 ช่อง ขึ้นสะพาน: `up` = ทิศที่ขึ้น · col 1 = ตีนบันได, 2 = ติดสะพาน · part f = ผนังสามเหลี่ยมใต้บันได (แถวเดียวกับด้านใต้สะพาน)
 */
export function sideStairTile(pal: GroundPalette, up: "east" | "west", col: 1 | 2, part: (typeof DECK_PARTS)[number] | "f"): Rgba {
  const img = blank(T, T);
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const X = x + (col - 1) * T, step = Math.floor(X / 8), k = X % 8;
      let s: number;
      if (part === "f") {
        const h = Math.round(((step + 1) * 28) / 8);
        if (y >= h) continue;
        s = y === h - 1 || X === 0 ? 0 : k === 0 && y >= h - 4 ? 0 : Math.max(0, brickShade(x, y) - (y < 3 ? 1 : 0));
      } else {
        s = parapet(part, y);
        if (s < 0) {
          s = k === 0 ? 0 : k === 1 ? 4 : k === 7 ? 2 : ph(x, y, 201) < 0.1 ? 3 : 4;
          if (k >= 5 && s === 4) s = 3;
          if (part === "n" && y < PARAPET.n + 2) s = Math.max(0, s - 1);
        } else if (X < 5) s = X === 0 || X === 4 ? 0 : s; // เสาหัวราว
      }
      put(img, x, y, pal.stone[s]);
    }
  return up === "east" ? img : mirror(img);
}
/** ท่าเรือไม้ยื่นลงน้ำทางใต้: l/m/r × body/end (end = ปลายท่า มีเสาค้ำลงน้ำ) */
export function jettyTile(pal: GroundPalette, row: "body" | "end", col: FaceCol): Rgba {
  const img = blank(T, T);
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const side = col === "l" ? x : col === "r" ? T - 1 - x : 99;
      const post = side < 5 && wrap(y, T) >= 12 && wrap(y, T) < 20;
      const END = 22;
      if (row === "end" && y >= END) {
        const leg = (col === "l" && x >= 1 && x < 5) || (col === "r" && x >= T - 5 && x < T - 1) || (col === "m" && x >= 14 && x < 18);
        if (y < END + 3) put(img, x, y, pal.wood[y === END ? 1 : 0]);
        else if (leg && y < T - 1) put(img, x, y, pal.wood[y > T - 4 ? 0 : 1]);
        continue;
      }
      let s: number;
      if (post) s = side === 0 || side === 4 || y === 19 ? 0 : y <= 14 ? 4 : 2;
      else if (side === 0) s = 0;
      else {
        const k = wrap(y, 8), plank = Math.floor(wrap(y, T) / 8), seam = wrap(x + plank * 13, T) === 5;
        s = k === 7 ? 0 : k === 0 ? 4 : seam ? 1 : ph(Math.floor(x / 5), y, 211) < 0.2 ? 2 : 3;
      }
      put(img, x, y, pal.wood[s]);
    }
  return img;
}
/** เสาไฟเมือง 1×2 ช่อง (แสงจริง client ทำจากเลเยอร์ LightSources) */
export function lampTile(pal: GroundPalette, part: "top" | "base"): Rgba {
  const img = blank(T, T), iron = pal.stone;
  const rect = (x0: number, y0: number, w: number, h: number, c: Rgb) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) put(img, x, y, c); };
  if (part === "top") {
    rect(14, 6, 4, 1, iron[0]); rect(12, 7, 8, 2, iron[0]); rect(13, 7, 5, 1, iron[2]);
    rect(11, 9, 10, 11, iron[0]); rect(12, 10, 8, 9, EXTRA_COLORS[1]); rect(13, 11, 4, 5, EXTRA_COLORS[0]);
    rect(16, 10, 1, 9, iron[0]); rect(13, 20, 6, 2, iron[0]);
    rect(15, 22, 3, 10, iron[0]); rect(15, 22, 1, 10, iron[2]);
  } else {
    rect(15, 0, 3, 20, iron[0]); rect(15, 0, 1, 20, iron[2]);
    rect(13, 18, 7, 3, iron[0]); rect(12, 21, 9, 4, iron[0]); rect(13, 19, 4, 1, iron[2]); rect(13, 22, 6, 1, iron[2]);
  }
  return img;
}

/**
 * ลานปูอิฐของเมือง (เลเยอร์ทับพื้น · ชุดมุม 16 แบบ มุม 1 = นอกลาน) — ขอบหินโค้งตามมุม อิฐก้างปลาสีอุ่นตัดกับทางหินเทา
 */
export function plazaTile(pal: GroundPalette, c: Corners): Rgba {
  const img = blank(T, T);
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const u = (x + 0.5) / T, v = (y + 0.5) / T;
      const out = c[0] * (1 - u) * (1 - v) + c[1] * u * (1 - v) + c[2] * u * v + c[3] * (1 - u) * v;
      if (out > 0.5) continue;
      if (out > 0.36) { put(img, x, y, pal.stone[out > 0.47 ? 0 : out > 0.39 ? (wrap(x + y, 16) === 0 ? 1 : 4) : 1]); continue; }
      // ก้างปลา: ก้อน 8×4 สลับแนว
      const bx = Math.floor(x / 8), by = Math.floor(y / 8), horiz = (bx + by) % 2 === 0;
      const lx = wrap(x, 8), ly = wrap(y, 8);
      const joint = horiz ? ly % 4 === 3 || lx === 7 : lx % 4 === 3 || ly === 7;
      const brick = horiz ? by * 2 + (ly >> 2) + bx * 9 : bx * 2 + (lx >> 2) + by * 9 + 40;
      const t = hash(brick, horiz ? bx : by, 221);
      put(img, x, y, pal.plaza[joint ? 1 : t < 0.22 ? 2 : t > 0.8 ? 4 : 3]);
    }
  return img;
}

/**
 * กองหิมะบนถนน/ลาน (เลเยอร์ `Snow` เปิดเฉพาะฤดูหนาว · มุม 1 = มีหิมะ) — ใช้เส้นขอบและลายเดียวกับขอบหญ้า/ทาง
 * จึงต่อกับหญ้าที่เป็นหิมะในช่องข้าง ๆ ได้พอดี · ฝั่งล่างมีเงาบาง ๆ ให้ดูเป็นกอง
 */
export function snowTile(pal: GroundPalette, c: Corners): Rgba {
  const img = blank(T, T);
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const { g, dfdy } = field(c, x, y);
      if (g >= 0.5) put(img, x, y, g < 0.545 && !c.every(Boolean) ? pal.snow[dfdy < 0 ? 1 : 2] : color({ ...pal, grass: pal.snow }, "grass", grass(x, y, 0)));
      else if (dfdy < 0 && g > 0.44) put(img, x, y, pal.snow[0]);
    }
  return img;
}

/** พุ่มเรือนยอดไม้ทึบขอบป่า (Dense Forest Canopy Autotile · มุม 1 = อยู่ในป่าทึบ) วาดพุ่มใบไม้ทรงกลมซ้อนชั้น ไม่แบนเหมือนพื้นหญ้า */
const CANOPY_DOMES: [number, number, number][] = [
  [8, 7, 10], [23, 9, 9.5], [15, 19, 10.5], [3, 25, 9], [28, 25, 9.5],
];
export function canopyTile(pal: GroundPalette, c: Corners): Rgba {
  const img = blank(T, T);
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const { g, dfdy } = field(c, x, y);
      const scallop = (fbm(x * 1.1, y * 1.1, 311) - 0.5) * 0.22 + (Math.sin((x + y * 0.4) * 0.55) + Math.cos((y - x * 0.5) * 0.6)) * 0.05;
      const v = g + scallop;
      if (v >= 0.47) {
        let best = 99;
        for (const [cx, cy, r] of CANOPY_DOMES) {
          let dx = Math.abs(x - cx), dy = Math.abs(y - cy);
          dx = Math.min(dx, T - dx); dy = Math.min(dy, T - dy);
          const d = Math.hypot(dx, dy) / r;
          if (d < best) best = d;
        }
        const leafNoise = fbm(x * 1.7, y * 1.7, 317) + bayer(x, y) * 0.2;
        const rim = !c.every(Boolean) && v < 0.63;
        let s: number;
        if (v < 0.505 && !c.every(Boolean)) s = 0; // ขอบนอกหยักเข้ม
        else if (best > 0.92) s = 0; // ร่องเงาระหว่างทรงพุ่มยอดไม้
        else if (best < 0.48) s = rim ? (leafNoise > 0.48 ? 4 : 3) : leafNoise > 0.52 ? 3 : 2; // ยอดพุ่มสว่างรับแสง
        else s = rim ? (dfdy > 0 && leafNoise > 0.5 ? 3 : 2) : leafNoise > 0.55 ? 2 : 1;
        put(img, x, y, pal.canopy[s]);
      } else if (v >= 0.39 && !c.every(Boolean)) {
        put(img, x, y, pal.canopy[0], 115); // เงาพุ่มไม้ตกบนพื้นหญ้า
      }
    }
  return img;
}

// ---------- tileset ----------
export type TileInfo = { name: string; img: Rgba; wang?: [Terrain, Terrain, Terrain, Terrain]; anim?: number[]; probability?: number; /** ชุดคลอง: มุมที่เป็นบก = 1 */ canal?: Corners };

/** 16 แบบมุม ตัด 0000 / 1111 (= พื้นเดี่ยว) เหลือ 14 */
export const CORNER_SETS: Corners[] = Array.from({ length: 16 }, (_, i) => [(i >> 3) & 1, (i >> 2) & 1, (i >> 1) & 1, i & 1] as Corners).filter(
  (c) => c.some((v) => v) && c.some((v) => !v),
);

export function buildTileset(pal: GroundPalette): TileInfo[] {
  const tiles: TileInfo[] = [];
  const add = (t: TileInfo) => tiles.push(t) - 1;
  const animated = (base: Omit<TileInfo, "img" | "anim">, frame: (f: number) => Rgba) => {
    const first = add({ ...base, img: frame(0) });
    const ids = [first];
    for (let f = 1; f < FRAMES; f++) ids.push(add({ name: `${base.name}@${f}`, img: frame(f) }));
    tiles[first].anim = ids;
  };
  for (const m of ["grass", "dirt", "path", "sand"] as Terrain[])
    for (let v = 0; v < VARIANTS; v++)
      add({ name: `${m}-${v}`, img: pureTile(pal, m, v, 0), wang: [m, m, m, m], probability: v === 0 ? 1 : 0.25 });
  add({ name: "tilled", img: soilTile(pal, false) });
  add({ name: "tilled-wet", img: soilTile(pal, true) });
  for (const m of ["shallow", "sea"] as Terrain[]) animated({ name: m, wang: [m, m, m, m] }, (f) => pureTile(pal, m, 0, f));
  for (const [a, b] of PAIRS) {
    const anim = WATER.has(a) || WATER.has(b);
    for (const c of CORNER_SETS) {
      const wang = c.map((v) => (v ? a : b)) as TileInfo["wang"];
      const name = `${a}/${b}-${c.join("")}`;
      if (anim) animated({ name, wang }, (f) => edgeTile(pal, a, b, c, f));
      else add({ name, wang, img: edgeTile(pal, a, b, c, 0) });
    }
  }
  // ---- ต่อท้าย (เพิ่ม 2026-12-11) — ห้ามแทรกข้างบน เลขช่องเดิมต้องไม่เลื่อน ----
  for (const [a, b] of RIVER_PAIRS)
    for (const c of CORNER_SETS) {
      const wang = c.map((v) => (v ? a : b)) as TileInfo["wang"];
      animated({ name: `${a}/${b}-${c.join("")}`, wang }, (f) => edgeTile(pal, a, b, c, f));
    }
  for (const part of WATERFALL_PARTS) animated({ name: `waterfall-${part}` }, (f) => waterfallTile(pal, part, f));
  // ---- ต่อท้าย (เพิ่ม 2026-12-14) หน้าผา/กำแพง/บันได ----
  for (const kind of LEVEL_KINDS) {
    for (const r of FACE_ROWS) for (const c of FACE_COLS) add({ name: `${kind}-${r}-${c}`, img: faceTile(pal, kind, r, c) });
    for (const e of EDGE_PARTS) add({ name: `${kind}-edge-${e}`, img: levelEdgeTile(pal, kind, e) });
  }
  for (const r of FACE_ROWS) for (const c of FACE_COLS) add({ name: `stairs-${r}-${c}`, img: stairTile(pal, r, c) });
  for (const c of [[0, 0, 0, 0] as Corners, ...CORNER_SETS]) animated({ name: `canal-${c.join("")}`, canal: c }, (f) => canalTile(pal, c, f));
  // ---- ต่อท้าย (#107) ----
  add({ name: "tilled-fertilized", img: fertilizedTile(pal, false) });
  add({ name: "tilled-wet-fertilized", img: fertilizedTile(pal, true) });
  // ---- ต่อท้าย (สะพาน/บันไดข้าง/ท่าเรือ/เสาไฟ/น้ำตกคลอง) ----
  for (const d of DECK_PARTS) add({ name: `bridge-deck-${d}`, img: bridgeDeckTile(pal, d) });
  for (const a of ["pier", ...ARCH_PARTS] as const) add({ name: a === "pier" ? "bridge-pier" : `bridge-arch-${a}`, img: bridgeFaceTile(pal, a) });
  for (const up of ["east", "west"] as const)
    for (const c of [1, 2] as const) for (const d of [...DECK_PARTS, "f"] as const) add({ name: `sidestairs-${up}-${c}-${d}`, img: sideStairTile(pal, up, c, d) });
  for (const rw of ["body", "end"] as const) for (const c of FACE_COLS) add({ name: `jetty-${rw}-${c}`, img: jettyTile(pal, rw, c) });
  for (const l of ["top", "base"] as const) add({ name: `lamp-${l}`, img: lampTile(pal, l) });
  for (const part of WATERFALL_PARTS) animated({ name: `canalfall-${part}` }, (f) => waterfallTile(pal, part, f, "canal"));
  for (const c of [[0, 0, 0, 0] as Corners, ...CORNER_SETS]) add({ name: `plaza-${c.join("")}`, img: plazaTile(pal, c) });
  for (const c of CORNER_SETS) animated({ name: `quay-${c.join("")}` }, (f) => quayTile(pal, c, f));
  for (const c of [...CORNER_SETS, [1, 1, 1, 1] as Corners]) add({ name: `snow-${c.join("")}`, img: snowTile(pal, c) });
  for (let v = VARIANTS; v < VARIANTS + MORE_GRASS; v++) add({ name: `grass-${v}`, img: pureTile(pal, "grass", v, 0), wang: ["grass", "grass", "grass", "grass"] });
  // ---- ต่อท้ายหลัง GID 480 (ห้ามแทรกก่อนหน้านี้ เพื่อคง GID เดิมของ TownScene) ----
  for (const [a, b] of EXTRA_PAIRS)
    for (const c of CORNER_SETS) add({ name: `${a}/${b}-${c.join("")}`, wang: c.map((v) => (v ? a : b)) as TileInfo["wang"], img: edgeTile(pal, a, b, c, 0) });
  for (const d of DECK_PARTS) add({ name: `woodbridge-deck-${d}`, img: woodBridgeDeckTile(pal, d) });
  for (const a of ["pier", ...ARCH_PARTS] as const) add({ name: a === "pier" ? "woodbridge-pier" : `woodbridge-arch-${a}`, img: woodBridgeFaceTile(pal, a) });
  for (const c of [...CORNER_SETS, [1, 1, 1, 1] as Corners]) add({ name: `canopy-${c.join("")}`, img: canopyTile(pal, c) });
  return tiles;
}

export const COLUMNS = 16;
export function sheet(tiles: TileInfo[]): Rgba {
  const rows = Math.ceil(tiles.length / COLUMNS);
  const out = blank(COLUMNS * T, rows * T);
  tiles.forEach((t, i) => blit(out, t.img, (i % COLUMNS) * T, Math.floor(i / COLUMNS) * T));
  return out;
}

export function blit(dst: Rgba, src: Rgba, dx: number, dy: number, sx = 0, sy = 0, w = src.w, h = src.h) {
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const tx = dx + x, ty = dy + y;
      if (tx < 0 || ty < 0 || tx >= dst.w || ty >= dst.h) continue;
      const si = ((sy + y) * src.w + sx + x) * 4;
      if (src.data[si + 3] < 128) continue;
      const di = (ty * dst.w + tx) * 4;
      dst.data[di] = src.data[si]; dst.data[di + 1] = src.data[si + 1]; dst.data[di + 2] = src.data[si + 2]; dst.data[di + 3] = 255;
    }
}

const hex = (c: Rgb) => "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");

/** tileset ของ Tiled (.tsj) + wangset แบบมุม → ใช้แปรง Terrain ระบายพื้นได้ */
export function tsj(tiles: TileInfo[], pal: GroundPalette, image: string) {
  const rows = Math.ceil(tiles.length / COLUMNS);
  const colorId = (t: Terrain) => TERRAINS.indexOf(t) + 1;
  return {
    type: "tileset",
    version: "1.10",
    name: "ground",
    tilewidth: T,
    tileheight: T,
    tilecount: tiles.length,
    columns: COLUMNS,
    image,
    imagewidth: COLUMNS * T,
    imageheight: rows * T,
    margin: 0,
    spacing: 0,
    tiles: tiles.map((t, id) => ({
      id,
      ...(t.probability !== undefined && t.probability !== 1 ? { probability: t.probability } : {}),
      properties: [{ name: "name", type: "string", value: t.name }],
      ...(t.anim ? { animation: t.anim.map((tileid) => ({ tileid, duration: FRAME_MS })) } : {}),
    })),
    wangsets: [
      {
        name: "ground",
        type: "corner",
        tile: -1,
        colors: TERRAINS.map((m) => ({ name: m, color: hex(pal[m][2]), tile: tiles.findIndex((t) => t.wang?.every((w) => w === m)), probability: 1 })),
        wangtiles: tiles.flatMap((t, tileid) =>
          t.wang ? [{ tileid, wangid: [0, colorId(t.wang[1]), 0, colorId(t.wang[2]), 0, colorId(t.wang[3]), 0, colorId(t.wang[0])] }] : [],
        ),
      },
      {
        // วางบนเลเยอร์ทับพื้น: มุมที่ไม่ใช่คลอง = ว่าง (โปร่ง)
        name: "canal",
        type: "corner",
        tile: -1,
        colors: [{ name: "canal", color: hex(pal.canal[2]), tile: tiles.findIndex((t) => t.canal?.every((v) => !v)), probability: 1 }],
        wangtiles: tiles.flatMap((t, tileid) => {
          if (!t.canal) return [];
          const w = t.canal.map((v) => (v ? 0 : 1));
          return [{ tileid, wangid: [0, w[1], 0, w[2], 0, w[3], 0, w[0]] }];
        }),
      },
    ],
  };
}

/** เลือก tile จากพื้นที่มุมทั้ง 4 (ใช้ทำภาพตัวอย่าง และให้ client/เครื่องมือแมพใช้ต่อได้) */
export function resolveCell(tiles: TileInfo[], c: [Terrain, Terrain, Terrain, Terrain], pick = 0): number {
  const uniq = [...new Set(c)];
  if (uniq.length === 1) {
    const ids = tiles.flatMap((t, i) => (t.wang && t.wang.every((w) => w === uniq[0]) ? [i] : []));
    const w = ids.map((i) => tiles[i].probability ?? 1); // สุ่มตามน้ำหนักเดียวกับแปรงใน Tiled
    let r = ((pick % 1000) / 1000) * w.reduce((a, b) => a + b, 0);
    return ids[w.findIndex((v) => (r -= v) < 0)] ?? ids[0];
  }
  const id = tiles.findIndex((t) => t.wang && t.wang.every((w, k) => w === c[k]));
  if (id < 0) throw new Error(`ไม่มีขอบต่อสำหรับ ${uniq.join(" + ")} (มุม ${c.join(",")}) — คู่ที่มี: ${ALL_PAIRS.map((p) => p.join("/")).join(", ")}`);
  return id;
}
