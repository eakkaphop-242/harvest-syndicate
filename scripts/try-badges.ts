/** pnpm try:badges — ตรวจป้ายดาว + ป้ายใกล้เน่า (ไม่เขียนไฟล์) */
import { readFileSync } from "node:fs";
import { CELL, STARS, parseBadges, spoilBadge, starBadge, strip } from "./lib/badges.js";
import { readImage } from "./lib/image-io.js";
import type { Rgba } from "./lib/pixelize.js";

const c = parseBadges(JSON.parse(readFileSync("art/badges.json", "utf8")));
let fail = 0;
const check = (name: string, ok: boolean, info = "") => {
  console.log(`${ok ? "✅" : "❌"} ${name}${info ? ` — ${info}` : ""}`);
  if (!ok) fail++;
};
const solid = (img: Rgba) => {
  const out: [number, number][] = [];
  for (let k = 0; k < CELL * CELL; k++) if (img.data[k * 4 + 3]) out.push([k % CELL, (k / CELL) | 0]);
  return out;
};
const stars = STARS.map((s) => starBadge(c, s));
const spoil = spoilBadge(c);

check("ป้ายดาวอยู่มุมซ้ายล่าง (ไม่เกินครึ่งช่อง)", stars.every((s) => solid(s).every(([x, y]) => x < 16 && y >= 16)));
check("ป้ายใกล้เน่าอยู่มุมขวาบน", solid(spoil).every(([x, y]) => x >= 16 && y < 16));
check("มุมขวาล่างว่าง (ที่ของตัวเลขจำนวนกอง)", [...stars, spoil].every((s) => !solid(s).some(([x, y]) => x >= 16 && y >= 16)));
check("ไม่มีพิกเซลครึ่งโปร่ง", [...stars, spoil].every((s) => s.data.every((v, i) => i % 4 !== 3 || v === 0 || v === 255)));
const grey = (s: Rgba) => solid(s).map(([x, y]) => { const i = (y * CELL + x) * 4; return `${x},${y},${s.data.slice(i, i + 3).join() === c.digit.join() ? "d" : ""}`; }).join("|");
check("4 ระดับแยกออกแม้ไม่ดูสี (ตัวเลขต่างกัน)", new Set(stars.map(grey)).size === STARS.length);
check("4 ระดับสีต่างกัน", new Set(STARS.map((s) => c.stars[s][1].join())).size === STARS.length);
for (const [file, want] of [["quality-stars", strip(stars)], ["spoil-warning", spoil]] as const) {
  const got = await readImage(`public/game/sprites/ui/${file}.png`).catch(() => null);
  check(`${file}.png ตรงกับสีใน art/badges.json`, !!got && Buffer.compare(Buffer.from(got.data), Buffer.from(want.data)) === 0, got ? "" : "ไม่เจอไฟล์ — รัน pnpm badges");
}
console.log(fail ? `\n${fail} ข้อไม่ผ่าน` : "\nผ่านทั้งหมด");
process.exit(fail ? 1 : 0);
