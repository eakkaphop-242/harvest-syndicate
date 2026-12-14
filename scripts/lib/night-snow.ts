// อาคารกลางคืน + หิมะ: เอาแสงไฟจากภาพกลางคืนมาใส่ภาพหิมะ (Gemini ให้มาแค่ ปกติ / หิมะ / ไฟกลางคืน)
// ภาพหิมะมักเลื่อนไปไม่กี่พิกเซล (หิมะกองใต้ตึกดันภาพขึ้น) → หาตำแหน่งที่ตรงกันก่อน แล้วย้ายเฉพาะพิกเซลที่สว่างขึ้นตอนเปิดไฟและไม่มีหิมะบัง
import type { Rgba } from "./pixelize.js";

const MAX_SHIFT = 10;
export type NightSnow = { sheet: Rgba; dx: number; dy: number; match: number; lit: number };

/** sheet = 3 เฟรมเรียงกัน (ปกติ, หิมะ, ไฟกลางคืน) → 4 เฟรม (เฟรมที่ 4 = หิมะ + ไฟ) */
export function addNightSnow(src: Rgba, cellW: number): NightSnow {
  const h = src.h, at = (f: number, x: number, y: number) => (y * src.w + f * cellW + x) * 4;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < cellW && y < h;
  const d = src.data;
  const diff = (a: number, b: number) => Math.abs(d[a]! - d[b]!) + Math.abs(d[a + 1]! - d[b + 1]!) + Math.abs(d[a + 2]! - d[b + 2]!);
  const snowy = (i: number) => d[i + 2]! > 165 && d[i + 2]! >= d[i]! - 4; // ขาวอมฟ้า

  let best = { dx: 0, dy: 0, match: -1 };
  for (let dy = -MAX_SHIFT; dy <= MAX_SHIFT; dy++)
    for (let dx = -MAX_SHIFT; dx <= MAX_SHIFT; dx++) {
      let same = 0, all = 0;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < cellW; x++) {
          const a = at(0, x, y);
          if (!d[a + 3] || !inside(x + dx, y + dy)) continue;
          const b = at(1, x + dx, y + dy);
          if (!d[b + 3] || snowy(b)) continue;
          all++;
          if (diff(a, b) < 60) same++;
        }
      const match = all ? same / all : 0;
      if (match > best.match) best = { dx, dy, match };
    }

  const out: Rgba = { w: cellW * 4, h, data: new Uint8Array(cellW * 4 * h * 4) };
  const to = (f: number, x: number, y: number) => (y * out.w + f * cellW + x) * 4;
  for (let f = 0; f < 4; f++)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < cellW; x++) { const i = at(f === 3 ? 1 : f, x, y); out.data.set(d.subarray(i, i + 4), to(f, x, y)); }
  let lit = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < cellW; x++) {
      const a = at(0, x, y), n = at(2, x, y), X = x + best.dx, Y = y + best.dy;
      if (!d[a + 3] || !d[n + 3] || !inside(X, Y)) continue;
      const gain = d[n]! + d[n + 1]! + d[n + 2]! - d[a]! - d[a + 1]! - d[a + 2]!, w = at(1, X, Y);
      if (gain < 50 || !d[w + 3] || (snowy(w) && !snowy(a))) continue;
      out.data.set(d.subarray(n, n + 3), to(3, X, Y));
      lit++;
    }
  return { sheet: out, ...best, lit };
}
