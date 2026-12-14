/**
 * ของตกแต่งแมปแบบวาดด้วยสคริปต์ (ชั่วคราว รอภาพจริงจาก issue #164/#170) — ใช้ในภาพร่างเมืองเท่านั้น ไม่ใช่ไฟล์เกม
 * จุดยืน (anchor) = กลางล่างของภาพ
 */
import { T, blank, type GroundPalette } from "./tiles.js";
import type { Rgb, Rgba } from "./pixelize.js";

const rnd = (x: number, y: number, s: number) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const mix = (a: Rgb, b: Rgb, t: number) => a.map((v, i) => Math.round(v + (b[i]! - v) * t)) as Rgb;
const px = (i: Rgba, x: number, y: number, c: Rgb) => { if (x >= 0 && y >= 0 && x < i.w && y < i.h) i.data.set([...c, 255], (y * i.w + x) * 4); };
const rect = (i: Rgba, x: number, y: number, w: number, h: number, c: Rgb) => { for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++) px(i, a, b, c); };
const box = (i: Rgba, x: number, y: number, w: number, h: number, line: Rgb, fill: Rgb, hi?: Rgb) => { rect(i, x, y, w, h, line); rect(i, x + 1, y + 1, w - 2, h - 2, fill); if (hi) rect(i, x + 1, y + 1, w - 2, 1, hi); };
const INK: Rgb = [36, 28, 34];

/** พุ่มใบ: รวมวงกลมหลายวง แสงจากซ้ายบน */
function foliage(img: Rgba, blobs: [number, number, number][], ramp: Rgb[], seed: number) {
  for (let y = 0; y < img.h; y++)
    for (let x = 0; x < img.w; x++) {
      let best = -1, shade = 0;
      for (const [bx, by, r] of blobs) {
        const d = Math.hypot(x - bx, (y - by) * 1.08) + (rnd(x >> 1, y >> 1, seed) - 0.5) * 2.2;
        if (d > r) continue;
        const k = 1 - d / r;
        if (k > best) { best = k; shade = 0.5 - ((x - bx) * 0.35 + (y - by) * 0.75) / r * 0.55; }
      }
      if (best < 0) continue;
      const edge = best < 0.07, v = shade + (rnd(x >> 1, y >> 1, seed + 3) - 0.5) * 0.36;
      px(img, x, y, edge ? ramp[0]! : ramp[v < 0.2 ? 1 : v < 0.5 ? 2 : v < 0.8 ? 3 : 4]!);
    }
}
const leaf = (pal: GroundPalette, k: number): Rgb[] => pal.grass!.map((c, i) => mix(c, [[24, 44, 40], [40, 60, 38], [58, 88, 48]][k % 3] as Rgb, 0.42 - i * 0.05));

export function props(pal: GroundPalette): Record<string, Rgba> {
  const wood = pal.wood!, stone = pal.stone!, out: Record<string, Rgba> = {};
  for (let k = 0; k < 3; k++) {
    const t = blank(72, 92);
    for (let x = 14; x < 60; x++) for (let y = 80; y < 92; y++) if (Math.hypot((x - 37) / 23, (y - 86) / 5.5) < 1 && (x + y) % 2) px(t, x, y, pal.grass![0]!);
    box(t, 31, 58, 11, 30, wood[0]!, wood[1]!); rect(t, 33, 60, 3, 26, wood[2]!);
    foliage(t, [[[36, 26, 22], [20, 40, 17], [53, 41, 17], [36, 48, 19]], [[36, 22, 18], [24, 36, 18], [50, 34, 17], [38, 50, 18]], [[34, 28, 24], [18, 44, 14], [52, 46, 16], [36, 50, 16]]][k] as [number, number, number][], leaf(pal, k), 31 + k * 7);
    out[`tree-${k}`] = t;
    const b = blank(40, 30);
    foliage(b, [[13, 17, 11], [26, 16, 12], [20, 11, 10]], leaf(pal, k), 71 + k);
    out[`bush-${k}`] = b;
  }
  const FL: Rgb[] = [[232, 108, 120], [244, 200, 92], [236, 232, 240], [150, 120, 210]];
  const fl = blank(64, 26);
  box(fl, 0, 12, 64, 14, stone[0]!, stone[2]!, stone[4]!);
  foliage(fl, [[10, 10, 8], [22, 8, 8], [34, 10, 8], [46, 8, 8], [55, 10, 8]], leaf(pal, 2), 91);
  for (let i = 0; i < 26; i++) { const x = 3 + Math.floor(rnd(i, 1, 5) * 57), y = 2 + Math.floor(rnd(i, 2, 5) * 11), c = FL[i % 4]!; rect(fl, x, y, 3, 2, c); px(fl, x + 1, y, mix(c, [255, 255, 255], 0.5)); }
  out.flowers = fl;

  // น้ำพุกลางลาน: อ่างหินกลมสองชั้น
  const f = blank(136, 124), W = pal.canal!;
  const ring = (cy: number, rx: number, ry: number, wall: number) => {
    for (let y = 0; y < f.h; y++)
      for (let x = 0; x < f.w; x++) {
        const d = Math.hypot((x - 67.5) / rx, (y - cy) / ry), low = Math.hypot((x - 67.5) / rx, (y - cy - wall) / ry);
        if (d > 1 && low <= 1 && y > cy) px(f, x, y, stone[low > 0.97 ? 0 : (x + (Math.floor((y - cy) / 8) % 2) * 8) % 16 === 0 ? 0 : y % 8 === 0 ? 1 : 2]!);
        else if (d <= 1) px(f, x, y, d > 0.97 ? stone[0]! : d > 0.84 ? stone[4]! : d > 0.8 ? stone[1]! : W[rnd(x >> 2, y, 7) > 0.86 ? 4 : rnd(x >> 3, y >> 1, 8) > 0.5 ? 2 : 1]!);
      }
  };
  ring(74, 66, 34, 14);
  box(f, 58, 34, 20, 44, stone[0]!, stone[2]!); rect(f, 60, 36, 5, 40, stone[4]!); rect(f, 72, 36, 4, 40, stone[1]!);
  ring(34, 28, 12, 6);
  box(f, 62, 12, 12, 22, stone[0]!, stone[3]!); rect(f, 64, 13, 3, 20, stone[4]!); box(f, 60, 8, 16, 6, stone[0]!, stone[4]!);
  for (const s of [-1, 1]) for (let t = 0; t < 40; t++) { const x = 67 + s * (26 + t * 0.2), y = 38 + t * 0.8; rect(f, Math.round(x), Math.round(y), 2, 2, t % 5 ? W[4]! : [236, 248, 246]); }
  out.fountain = f;

  const sign = blank(44, 54); // ป้ายลูกศรสองทาง
  box(sign, 20, 4, 6, 50, wood[0]!, wood[2]!); rect(sign, 21, 5, 1, 48, wood[4]!);
  box(sign, 8, 8, 34, 12, wood[0]!, wood[3]!, wood[4]!); box(sign, 2, 24, 34, 12, wood[0]!, wood[3]!, wood[4]!);
  for (let i = 0; i < 6; i++) { rect(sign, 42 - i, 8, 1, 6 - i, [0, 0, 0]); }
  rect(sign, 13, 13, 20, 2, wood[0]!); rect(sign, 9, 29, 20, 2, wood[0]!);
  for (let i = 0; i < 6; i++) for (let y = 0; y < 6 - i; y++) for (const [x, yy] of [[41 - i, 8 + y], [41 - i, 19 - y], [2 + i, 24 + y], [2 + i, 35 - y]]) sign.data[(yy! * sign.w + x!) * 4 + 3] = 0;
  out.sign = sign;

  const board = blank(104, 84); // กระดานแผนที่ย่าน: ช่องบ้านแต่ละหลัง
  for (const x of [8, 90]) box(board, x, 20, 7, 64, wood[0]!, wood[2]!);
  box(board, 4, 18, 96, 48, wood[0]!, wood[2]!, wood[4]!); box(board, 9, 23, 86, 38, wood[0]!, [226, 210, 170]);
  rect(board, 14, 41, 76, 3, [176, 150, 108]);
  for (let i = 0; i < 4; i++) for (const y of [26, 46]) box(board, 15 + i * 20, y, 14, 12, wood[0]!, i < 2 ? [204, 92, 74] : [196, 184, 150]);
  for (let y = 0; y < 14; y++) rect(board, 14 - y, 4 + y, 76 + y * 2, 1, y === 0 || y === 13 ? INK : y % 4 === 3 ? [112, 56, 46] : [158, 84, 66]);
  out.board = board;

  const pillar = blank(34, 76); // เสาประตูย่าน + โคม
  box(pillar, 5, 24, 24, 52, stone[0]!, stone[2]!); for (let y = 32; y < 76; y += 10) rect(pillar, 6, y, 22, 1, stone[0]!); rect(pillar, 6, 25, 3, 50, stone[4]!);
  box(pillar, 2, 18, 30, 8, stone[0]!, stone[4]!); box(pillar, 11, 4, 12, 14, INK, [244, 200, 92]); rect(pillar, 13, 6, 4, 8, [252, 240, 200]); rect(pillar, 9, 2, 16, 3, INK);
  out.pillar = pillar;

  const mail = blank(50, 46); // ตู้จดหมาย + ป้ายชื่อเจ้าของ
  box(mail, 7, 20, 4, 26, wood[0]!, wood[2]!); box(mail, 1, 10, 16, 13, INK, [176, 62, 58], [226, 120, 104]); rect(mail, 16, 5, 2, 9, [244, 200, 92]);
  box(mail, 24, 22, 4, 24, wood[0]!, wood[2]!); box(mail, 42, 22, 4, 24, wood[0]!, wood[2]!); box(mail, 21, 10, 28, 16, wood[0]!, wood[3]!, wood[4]!); rect(mail, 25, 15, 20, 2, wood[0]!); rect(mail, 25, 19, 13, 2, wood[0]!);
  out.mail = mail;

  const fh = blank(32, 26); for (const y of [6, 14]) box(fh, 0, y, 32, 5, wood[0]!, wood[3]!, wood[4]!); box(fh, 12, 0, 7, 26, wood[0]!, wood[2]!, wood[4]!); out["fence-h"] = fh;
  const fv = blank(8, 38); box(fv, 1, 0, 6, 38, wood[0]!, wood[2]!); rect(fv, 2, 1, 2, 36, wood[4]!); out["fence-v"] = fv;
  const bench = blank(48, 26); box(bench, 2, 2, 44, 7, wood[0]!, wood[3]!, wood[4]!); box(bench, 0, 12, 48, 7, wood[0]!, wood[3]!, wood[4]!); for (const x of [4, 40]) box(bench, x, 18, 4, 8, INK, INK); out.bench = bench;
  const crates = blank(58, 48); for (const [x, y] of [[2, 20], [30, 20], [15, 0]] as const) { box(crates, x, y, 27, 27, wood[0]!, wood[2]!, wood[4]!); rect(crates, x + 4, y + 4, 19, 3, wood[3]!); rect(crates, x + 4, y + 18, 19, 3, wood[3]!); for (let i = 0; i < 12; i++) rect(crates, x + 7 + i, y + 7 + i, 2, 1, wood[1]!); } out.crates = crates;
  const boat = blank(60, 110); for (let y = 0; y < 110; y++) { const t = y / 109, w = Math.round(28 * Math.min(1, Math.sin(Math.min(1, t * 1.6) * Math.PI / 2) ** 0.8) * (t > 0.9 ? 1 - (t - 0.9) * 2 : 1)); for (let x = 30 - w; x < 30 + w; x++) { const e = Math.min(x - 30 + w, 29 + w - x); px(boat, x, y, e < 1 || y === 109 ? INK : e < 5 ? wood[4]! : e < 7 ? wood[0]! : wood[y % 12 < 1 ? 0 : 2]!); } } for (const y of [40, 74]) box(boat, 8, y, 44, 9, wood[0]!, wood[3]!, wood[4]!); out.boat = boat;
  const stall = blank(100, 92); for (const x of [6, 90]) box(stall, x, 24, 5, 68, wood[0]!, wood[3]!); box(stall, 4, 62, 92, 26, wood[0]!, wood[2]!, wood[4]!); for (let x = 2; x < 98; x++) { const c: Rgb = Math.floor((x - 2) / 12) % 2 ? [236, 226, 204] : [170, 70, 62]; for (let y = 8; y < 36 + (((x - 2) % 12) > 1 && ((x - 2) % 12) < 10 ? 4 : 0); y++) px(stall, x, y, y === 8 || x === 2 || x === 97 ? INK : y > 32 ? mix(c, INK, 0.25) : c); } out["stall-empty"] = stall;
  // ---- ดอย / น้ำพุร้อน / ชายหาด ----
  const rockR: Rgb[] = pal.rock!;
  for (let k = 0; k < 2; k++) {
    const p = blank(56, 104); // สน
    box(p, 24, 84, 8, 18, wood[0]!, wood[1]!);
    foliage(p, [[28, 16, 9], [28, 28, 14], [28, 42, 18], [28, 58, 22], [28, 72, 25]].map(([x, y, r]) => [x!, y!, r! - k * 2]), leaf(pal, 0).map((c) => mix(c, [26, 58, 66], 0.35)), 121 + k);
    out[`pine-${k}`] = p;
    const r = blank(60, 42);
    foliage(r, k ? [[20, 24, 16], [40, 27, 14], [30, 16, 13]] : [[30, 24, 17], [14, 31, 10]], rockR, 131 + k);
    out[`rock-${k}`] = r;
    const c = blank(92, 112); // มะพร้าว เอนซ้าย/ขวา
    for (let y = 30; y < 110; y++) { const x = Math.round(46 + (k ? 1 : -1) * Math.sin((110 - y) / 80) * 14); rect(c, x - 4, y, 8, 1, wood[0]!); rect(c, x - 3, y, 6, 1, y % 7 === 0 ? wood[1]! : wood[3]!); }
    const hx = 46 + (k ? 1 : -1) * 12, lf = leaf(pal, 2);
    for (const [ax, ay] of [[-38, 8], [-30, -14], [-8, -24], [14, -23], [32, -10], [38, 10], [-20, 26], [22, 26]] as const)
      for (let t = 0; t <= 40; t++) { const u = t / 40, x = hx + ax * u, y = 30 + ay * u + u * u * 12, w = Math.round(6 * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.12))); for (let d = -w; d <= w; d++) px(c, Math.round(x), Math.round(y + d), Math.abs(d) === w ? lf[0]! : d < 0 ? lf[4]! : lf[2]!); }
    for (const dx of [-5, 1, 6]) box(c, hx + dx - 3, 31, 7, 7, INK, wood[2]!);
    out[`palm-${k}`] = c;
  }
  const on = blank(212, 150), HOT: Rgb[] = [[56, 128, 136], [84, 168, 170], [116, 198, 192], [160, 222, 210], [222, 246, 236]]; // บ่อน้ำพุร้อนล้อมหิน + ไอน้ำ
  for (let y = 40; y < 150; y++) for (let x = 0; x < 212; x++) { const d = Math.hypot((x - 106) / 88, (y - 92) / 42) + (rnd(x >> 3, y >> 3, 141) - 0.5) * 0.05; if (d < 1) px(on, x, y, HOT[d > 0.93 ? 0 : rnd(x >> 2, y, 142) > 0.93 ? 4 : rnd(x >> 3, y >> 2, 143) > 0.55 ? 2 : d > 0.7 ? 1 : 3]!); }
  const ringR: [number, number, number][] = []; for (let a = 0; a < 24; a++) { const t = (a / 24) * Math.PI * 2; if (a >= 5 && a <= 7) continue; ringR.push([106 + Math.cos(t) * 93, 92 + Math.sin(t) * 45, 9 + rnd(a, 1, 144) * 5]); }
  ringR.sort((a, b) => a[1] - b[1]).forEach((r, i) => foliage(on, [r], rockR, 150 + i));
  for (let i = 0; i < 9; i++) { const cx = 40 + i * 16, cy = 34 + ((i * 29) % 44); for (let y = -22; y < 16; y++) { const x = Math.round(cx + Math.sin(y / 6 + i) * 4), w = 3 + ((y + 22) % 9 < 5 ? 2 : 0); for (let d = -w; d <= w; d++) if ((x + d + cy + y) % 2 === 0) px(on, x + d, cy + y, [240, 248, 250]); } }
  out.onsen = on;
  const mine = blank(84, 84);
  for (let y = 0; y < 84; y++) for (let x = 0; x < 84; x++) if (Math.hypot((x - 42) / 30, (y - 84) / 64) < 1) px(mine, x, y, [26, 20, 26]);
  for (const x of [6, 68]) { box(mine, x, 16, 10, 68, wood[0]!, wood[2]!); rect(mine, x + 1, 17, 3, 66, wood[4]!); }
  box(mine, 0, 8, 84, 12, wood[0]!, wood[3]!, wood[4]!); for (const y of [62, 70, 78]) rect(mine, 26, y, 32, 3, wood[1]!); rect(mine, 30, 56, 3, 28, stone[3]!); rect(mine, 51, 56, 3, 28, stone[3]!);
  out.mine = mine;
  const um = blank(88, 84); rect(um, 43, 20, 3, 58, wood[4]!); // ร่มชายหาด + เสื่อ
  box(um, 50, 62, 34, 18, INK, [232, 196, 120], [248, 226, 166]); rect(um, 50, 68, 34, 3, [206, 92, 84]);
  for (let y = 4; y < 40; y++) for (let x = 0; x < 88; x++) { const d = Math.hypot((x - 44) / 42, (y - 38) / 33); if (d < 1) px(um, x, y, d > 0.95 || y === 39 ? INK : Math.floor((Math.atan2(38 - y, x - 44) / Math.PI) * 7) % 2 ? [240, 232, 214] : [214, 88, 80]); }
  out.parasol = um;
  return out;
}
export const PROP_T = T;
