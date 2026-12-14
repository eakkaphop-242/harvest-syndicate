import { T, blank } from "./tiles.js";
import type { Rgba } from "./pixelize.js";

/** จำลองสิ่งที่ client จะทำ (tint ทั้งจอ + จุดแสง + แสงทอดบนน้ำ) — ใช้ดูว่า palette ยังอ่านออกตอนมืด ไม่ใช่โค้ดเกม */
export function lit(src: Rgba, tint: [number, number, number], glow: number, lamps: [number, number][]): Rgba {
  const out = blank(src.w, src.h);
  for (let y = 0; y < src.h; y++)
    for (let x = 0; x < src.w; x++) {
      const i = (y * src.w + x) * 4;
      const onWater = src.data[i + 2] > src.data[i] + 25 && src.data[i + 1] > src.data[i] + 20;
      let l = 0, streak = 0;
      const dither = (((x * 5 + y * 3) % 8) / 8 - 0.5) * 0.16; // ขอบวงแสงแตกเป็นจุด ไม่เป็นเส้นคม
      for (const [lx, ly] of lamps) {
        if (Math.abs(x - lx) > 3.5 * T || Math.abs(y - ly) > 4 * T) continue;
        const d = Math.hypot(x - lx, (y - ly) * 1.2) / (3 * T) + dither;
        l += d < 0.35 ? 1 : d < 0.65 ? 0.6 : d < 1 ? 0.28 : 0; // วงแสงเป็นขั้น ให้เข้ากับ pixel art
        if (onWater && y > ly && y - ly < 3.6 * T && Math.abs(x - lx) < 4 + ((y >> 1) % 3) * 2 && y % 4 < 2) streak = Math.max(streak, 1 - (y - ly) / (4 * T));
      }
      l = Math.min(1.2, l) * glow;
      const warm = [1, 0.8, 0.5];
      for (let k = 0; k < 3; k++) out.data[i + k] = Math.min(255, src.data[i + k] * (tint[k] + l * warm[k]) + streak * glow * 190 * warm[k]);
      out.data[i + 3] = 255;
    }
  return out;
}

export const EVENING: [number, number, number] = [1.05, 0.82, 0.68];
export const NIGHT: [number, number, number] = [0.36, 0.42, 0.66];
