/**
 * pnpm badges — วาดป้ายวางทับไอคอนไอเทมจากสีใน art/badges.json
 *   → public/game/sprites/ui/quality-stars.png (128×32: 2★ 3★ 4★ 5★) + spoil-warning.png (32×32)
 *   → art/inbox/badges-preview.png (วางทับไอคอนผักจริง แถวบนกลางวัน แถวล่างมืดแบบกลางคืน)
 */
import { existsSync, readFileSync } from "node:fs";
import { readImage, writePng } from "./lib/image-io.js";
import { preview, type Rgba } from "./lib/pixelize.js";
import { CELL, STARS, parseBadges, spoilBadge, starBadge, strip } from "./lib/badges.js";

const colors = parseBadges(JSON.parse(readFileSync("art/badges.json", "utf8")));
const OUT = "public/game/sprites/ui";
const stars = STARS.map((s) => starBadge(colors, s));
const spoil = spoilBadge(colors);
await writePng(`${OUT}/quality-stars.png`, strip(stars));
await writePng(`${OUT}/spoil-warning.png`, spoil);

// ตัวอย่าง: ผักที่โทนใกล้กัน 4 ชนิด + สีจัด 2 ชนิด × [1★(ไม่มีป้าย), 2★, 3★, 4★, 5★, 4★+ใกล้เน่า]
const over = (dst: Rgba, src: Rgba, sx = 0) => {
  for (let y = 0; y < CELL; y++)
    for (let x = 0; x < CELL; x++) {
      const i = (y * src.w + sx + x) * 4;
      if (src.data[i + 3] === 255) dst.data.set(src.data.subarray(i, i + 4), (y * CELL + x) * 4);
    }
};
const rows: Rgba[] = [];
for (const crop of ["green-onion", "garlic", "bok-choy", "giant-daikon", "strawberry", "pumpkin"]) {
  const file = `public/game/sprites/crops/${crop}-icons.png`;
  if (!existsSync(file)) continue;
  const icon = await readImage(file);
  const cells = [[], [stars[0]], [stars[1]], [stars[2]], [stars[3]], [stars[2], spoil]].map((badges) => {
    const c: Rgba = { w: CELL, h: CELL, data: new Uint8Array(CELL * CELL * 4) };
    for (let i = 0; i < c.data.length; i += 4) c.data.set([214, 190, 150, 255], i);
    over(c, icon);
    for (const b of badges) over(c, b);
    return c;
  });
  const day = strip(cells);
  const night = { ...day, data: day.data.map((v, i) => (i % 4 === 3 ? v : Math.round(v * [0.45, 0.5, 0.75][i % 4]))) };
  rows.push(strip2(day, night));
}
function strip2(a: Rgba, b: Rgba): Rgba {
  const out: Rgba = { w: a.w + b.w, h: CELL, data: new Uint8Array((a.w + b.w) * CELL * 4) };
  for (let y = 0; y < CELL; y++) {
    out.data.set(a.data.subarray(y * a.w * 4, (y + 1) * a.w * 4), y * out.w * 4);
    out.data.set(b.data.subarray(y * b.w * 4, (y + 1) * b.w * 4), (y * out.w + a.w) * 4);
  }
  return out;
}
const all: Rgba = { w: rows[0].w, h: CELL * rows.length, data: new Uint8Array(rows[0].w * CELL * rows.length * 4) };
rows.forEach((r, i) => all.data.set(r.data, i * r.data.length));
await writePng("art/inbox/badges-preview.png", preview(all, 4, CELL));
console.log(`${OUT}/quality-stars.png (${CELL * STARS.length}×${CELL}: ${STARS.map((s) => `${s}★`).join(" ")}) · ${OUT}/spoil-warning.png (${CELL}×${CELL})`);
console.log("ดูภาพ: art/inbox/badges-preview.png (ซ้ายกลางวัน · ขวากลางคืน · ช่อง: 1★ 2★ 3★ 4★ 5★ 4★+ใกล้เน่า)");
