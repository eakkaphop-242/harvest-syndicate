/**
 * ป้ายวางทับไอคอนไอเทม (ไม่ใช้ AI — เล็กแค่ไม่กี่พิกเซลและต้องอยู่มุมเดิมเป๊ะ) · บรีฟ docs/proposals/issue-49 ข้อ 8.1–8.2
 * - ป้ายดาว 2★–5★ มุมซ้ายล่าง: ดาวสีตามระดับ + ตัวเลข (ตาบอดสีก็อ่านได้) · 5★ มีประกาย · 1★ ไม่มีป้าย
 * - ป้ายใกล้เน่า มุมขวาบน: เส้นกลิ่นเหม็นสีเขียว 2 เส้น (ลองก้อนเมฆแล้วดูเป็นบรอกโคลี)
 * มุมขวาล่างเว้นไว้ให้ตัวเลขจำนวนกอง
 */
import type { Rgb, Rgba } from "./pixelize.js";

export const CELL = 32;
export const STARS = [2, 3, 4, 5] as const;
export type StarLevel = (typeof STARS)[number];
export type BadgeColors = { outline: Rgb; digit: Rgb; stars: Record<StarLevel, [Rgb, Rgb, Rgb]>; spoil: [Rgb, Rgb, Rgb] };

const hex = (h: string): Rgb => {
  const m = /^#([0-9a-f]{6})$/i.exec(h);
  if (!m) throw new Error(`สีไม่ถูกต้อง: ${h}`);
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const three = (v: string[] | undefined, name: string): [Rgb, Rgb, Rgb] => {
  if (v?.length !== 3) throw new Error(`${name} ต้องมี 3 สี [เงา, หลัก, ไฮไลต์]`);
  return v.map(hex) as [Rgb, Rgb, Rgb];
};
export function parseBadges(j: { outline: string; digit: string; stars: Record<string, string[]>; spoil: string[] }): BadgeColors {
  return {
    outline: hex(j.outline),
    digit: hex(j.digit),
    stars: Object.fromEntries(STARS.map((s) => [s, three(j.stars[s], `stars.${s}`)])) as BadgeColors["stars"],
    spoil: three(j.spoil, "spoil"),
  };
}

// s เงา · m สีหลัก · h ไฮไลต์ (เส้นขอบเติมให้รอบ ๆ อัตโนมัติ)
const STAR = [
  "....h....",
  "...hmm...",
  "...hmm...",
  "hhhmmmmms",
  ".hmmmmms.",
  "..mmmms..",
  "..mmmms..",
  ".mms.mss.",
  ".ms...ss.",
];
const DIGITS: Record<StarLevel, string[]> = {
  2: ["ddd", "..d", "ddd", "d..", "ddd"],
  3: ["ddd", "..d", ".dd", "..d", "ddd"],
  4: ["d.d", "d.d", "ddd", "..d", "..d"],
  5: ["ddd", "d..", "ddd", "..d", "ddd"],
};
const SPARKLE = [".h.", "hhh", ".h."];
const STINK = [
  ".hh......",
  "hh....hh.",
  "hh...hh..",
  ".mm..mm..",
  "..mm..mm.",
  "..mm...mm",
  ".mm....mm",
  ".ss...ss.",
  "......ss.",
];

type Put = { map: string[]; x: number; y: number };

/** วาดชิ้นส่วนลงช่อง แล้วเติมเส้นขอบ 1 px รอบนอก */
function compose(parts: Put[], ink: Record<string, Rgb>, outline: Rgb): Rgba {
  const img: Rgba = { w: CELL, h: CELL, data: new Uint8Array(CELL * CELL * 4) };
  const set = (x: number, y: number, c: Rgb) => {
    if (x < 0 || y < 0 || x >= CELL || y >= CELL) throw new Error(`ป้ายล้นช่องที่ ${x},${y}`);
    img.data.set([...c, 255], (y * CELL + x) * 4);
  };
  const solid = new Set<number>();
  for (const p of parts)
    p.map.forEach((row, dy) =>
      [...row].forEach((ch, dx) => {
        if (ch === ".") return;
        set(p.x + dx, p.y + dy, ink[ch]);
        solid.add((p.y + dy) * CELL + p.x + dx);
      }),
    );
  for (const k of solid)
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const x = (k % CELL) + dx, y = ((k / CELL) | 0) + dy;
        if (!solid.has(y * CELL + x)) set(x, y, outline);
      }
  return img;
}

export function starBadge(c: BadgeColors, level: StarLevel): Rgba {
  const [s, m, h] = c.stars[level];
  const parts: Put[] = [
    { map: STAR, x: 1, y: 22 },
    { map: DIGITS[level], x: 11, y: 26 },
  ];
  if (level === 5) parts.push({ map: SPARKLE, x: 9, y: 19 });
  return compose(parts, { s, m, h, d: c.digit }, c.outline);
}

export function spoilBadge(c: BadgeColors): Rgba {
  const [s, m, h] = c.spoil;
  return compose([{ map: STINK, x: 21, y: 1 }], { s, m, h }, c.outline);
}

/** เรียงช่องเป็นแถวเดียว */
export function strip(cells: Rgba[]): Rgba {
  const out: Rgba = { w: CELL * cells.length, h: CELL, data: new Uint8Array(CELL * CELL * 4 * cells.length) };
  cells.forEach((c, i) => {
    for (let y = 0; y < CELL; y++) out.data.set(c.data.subarray(y * CELL * 4, (y + 1) * CELL * 4), (y * out.w + i * CELL) * 4);
  });
  return out;
}
