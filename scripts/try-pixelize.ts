// ลองสคริปต์แปลงภาพ (pnpm try:pixelize) โดยไม่ต้องมีรูปจาก Gemini:
// สร้างรูปปลอมแบบที่ Gemini ให้มา (1024px, ขอบเบลอ, noise, สีหลายพันสี, ต้นหอม 5 ระยะ)
// → แปลงเป็นแผ่น 160×32 → ตรวจกติกาภาพ · ไฟล์ทดสอบเขียนลง art/inbox/ (ไม่เข้า git)
import { pixelize, preview, type Rgba } from "./lib/pixelize.js";
import { addNightSnow } from "./lib/night-snow.js";
import { writePng } from "./lib/image-io.js";

const W = 1024;
const H = 360;
const img: Rgba = { w: W, h: H, data: new Uint8Array(W * H * 4) };
let seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

// พื้นหลังบานเย็น #FF00FF ตาม prompt (สีที่ไม่มีในผัก) + noise เหมือน Gemini ที่พื้นไม่เรียบสนิท
const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
for (let p = 0; p < W * H; p++) {
  const n = (rnd() - 0.5) * 16;
  img.data.set([clamp(250 + n), clamp(n + 4), clamp(250 + n), 255], p * 4);
}
// ผสมสีแบบนุ่ม ๆ ที่ขอบ (anti-aliasing) ตามความทึบ a
const paint = (x: number, y: number, c: number[], a: number) => {
  if (x < 0 || y < 0 || x >= W || y >= H || a <= 0) return;
  const i = (y * W + x) * 4;
  for (let k = 0; k < 3; k++) img.data[i + k] = clamp(img.data[i + k] * (1 - a) + (c[k] + (rnd() - 0.5) * 24) * a);
};
const blob = (cx: number, cy: number, rx: number, ry: number, c: number[]) => {
  for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++) {
    for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
      const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
      paint(x, y, c, Math.min(1, Math.max(0, ((1 - d) * Math.min(rx, ry)) / 3 + 0.5))); // ขอบเบลอ ~3 px
    }
  }
};

const stalks = [0, 2, 3, 5, 7]; // seed, sprout, young, mature, ready
const heights = [0, 40, 90, 140, 200];
stalks.forEach((n, f) => {
  const cx = 110 + f * 200;
  const ground = 320;
  blob(cx, ground, 70, 22, [92, 64, 44]); // ดินแปลง
  if (f === 0) blob(cx, ground - 8, 6, 5, [30, 24, 20]); // เมล็ด
  for (let s = 0; s < n; s++) {
    const lean = (s - (n - 1) / 2) * 0.12; // พัดทรง V
    for (let t = 0; t < heights[f]; t += 2) {
      const x = cx + lean * t + (s - (n - 1) / 2) * 5;
      const y = ground - 14 - t;
      const white = t < heights[f] * 0.25;
      blob(x, y, 5, 3, white ? [245, 247, 232] : [154, 230, 78]);
    }
  }
});
await writePng("art/inbox/try-fake-gemini.png", img);

const res = pixelize(img, { frames: 5, colors: 24 });
await writePng("art/inbox/try-pixelized.png", res.sheet);
await writePng("art/inbox/try-pixelized-preview.png", preview(res.sheet, 8, 32));

let pass = 0;
let fail = 0;
const check = (ok: boolean, msg: string) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${msg}`);
  ok ? pass++ : fail++;
};
const s = res.sheet;
const alpha = (x: number, y: number) => s.data[(y * s.w + x) * 4 + 3];
const colorsIn = new Set<string>();
for (let i = 0; i < s.data.length; i += 4) if (s.data[i + 3]) colorsIn.add(`${s.data[i]},${s.data[i + 1]},${s.data[i + 2]}`);
const srcColors = new Set<number>();
for (let i = 0; i < img.data.length; i += 4) srcColors.add((img.data[i] << 16) | (img.data[i + 1] << 8) | img.data[i + 2]);

check(s.w === 160 && s.h === 32, `ขนาดแผ่น 160×32 (ได้ ${s.w}×${s.h})`);
check(res.framesFound === 5, `แยกได้ 5 เฟรม (ได้ ${res.framesFound})`);
check(colorsIn.size <= 24, `สีเหลือ ≤ 24 (รูปต้นทาง ${srcColors.size} สี → ${colorsIn.size} สี)`);
check([...s.data].every((v, i) => i % 4 !== 3 || v === 0 || v === 255), "ไม่มีพิกเซลครึ่งโปร่ง (ไม่มี anti-aliasing)");
let edgeHit = 0;
for (let f = 0; f < 5; f++) for (let y = 0; y < 32; y++) edgeHit += (alpha(f * 32, y) ? 1 : 0) + (alpha(f * 32 + 31, y) ? 1 : 0);
check(edgeHit === 0, "ไม่มีอะไรล้นขอบซ้าย-ขวาของแต่ละช่อง");
const tops = [0, 1, 2, 3, 4].map((f) => {
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (alpha(f * 32 + x, y)) return 32 - y;
  return 0;
});
check(tops.every((t) => t > 0), `ทุกเฟรมมีภาพ (สูง ${tops.join("/")} px)`);
check(tops.every((t, i) => i === 0 || t >= tops[i - 1]), "ระยะโตสูงขึ้นเรื่อย ๆ (ใช้สเกลเดียวกันทุกเฟรม)");
check(tops[4] >= 28, "ระยะ ready สูงเกือบเต็มช่อง");
let whiteBase = 0;
for (let y = 0; y < 32; y++) {
  for (let x = 0; x < 32; x++) {
    const i = (y * s.w + 4 * 32 + x) * 4;
    if (s.data[i + 3] && s.data[i] > 200 && s.data[i + 1] > 200 && s.data[i + 2] > 180) whiteBase++;
  }
}
check(whiteBase >= 4, `ระยะ ready ยังเห็นโคนขาว (${whiteBase} px) ไม่โดนตัดเป็นพื้นหลัง`);
const magenta = colorsIn.has("255,0,255") || [...colorsIn].some((c) => { const [r, g, b] = c.split(",").map(Number); return r > 200 && g < 60 && b > 200; });
check(!magenta, "ไม่มีสีพื้นหลังบานเย็นหลุดเข้ามา");
// ซองเมล็ดสีน้ำตาลคราฟต์ข้างต้นสีเขียวตอง ต้องไม่โดนตัดขอบสีพื้นหลังจนกลายเป็นเขียว (เคสจริง #89)
const pack: Rgba = { w: 400, h: 200, data: new Uint8Array(400 * 200 * 4) };
for (let p = 0; p < 400 * 200; p++) {
  const x = p % 400;
  const y = (p / 400) | 0;
  const inLime = x > 40 && x < 160 && y > 40 && y < 160;
  const inTan = x > 240 && x < 360 && y > 40 && y < 160;
  pack.data.set(inLime ? [170, 220, 90, 255] : inTan ? [210, 170, 120, 255] : [255, 0, 255, 255], p * 4);
}
const packRes = pixelize(pack, { frames: 2, fit: "each" });
const tanAt = (packRes.sheet.data[(16 * 64 + 48) * 4] ?? 0) - (packRes.sheet.data[(16 * 64 + 48) * 4 + 1] ?? 0);
check(tanAt > 20, `สีน้ำตาลไม่ถูกเปลี่ยนเป็นเขียว (R−G ช่องซอง = ${tanAt})`);
// เงาโปร่งแสงบนพื้นบานเย็น (บทเรียน #164/#173): งานกลุ่มต้องตัดทิ้ง · ของสีม่วงที่มีเส้นขอบล้อมต้องอยู่ครบ
const shade: Rgba = { w: 400, h: 200, data: new Uint8Array(400 * 200 * 4) };
for (let p = 0; p < 400 * 200; p++) {
  const x = p % 400, y = (p / 400) | 0;
  const inside = (m: number) => x >= 100 + m && x < 300 - m && y >= 20 + m && y < 140 - m;
  shade.data.set(inside(20) ? [200, 40, 190, 255] : inside(0) ? [40, 60, 30, 255] : x >= 90 && x < 310 && y >= 140 && y < 170 ? [176, 0, 176, 255] : [255, 0, 255, 255], p * 4);
}
const pinkRows = (r: Rgba) => Array.from({ length: r.h }, (_, y) => y).filter((y) => Array.from({ length: r.w }, (_, x) => (y * r.w + x) * 4).some((i) => r.data[i + 3] === 255 && r.data[i]! - r.data[i + 1]! > 80));
const cut = pixelize(shade, { frames: 1, dropShadow: true }).sheet;
check(!pinkRows(cut).includes(31), "เงาบานเย็นใต้ของถูกตัด (dropShadow)");
check(pinkRows(cut).length > 5, "ของสีม่วงที่มีเส้นขอบล้อมไม่โดนตัด");
check(pinkRows(pixelize(shade, { frames: 1 }).sheet).includes(31), "ผัก (ไม่เปิด dropShadow) ได้ผลเหมือนเดิม");
// อาคารกลางคืน + หิมะ: ภาพหิมะเลื่อนขึ้น 3 px → ไฟต้องลงตรงหน้าต่างของภาพหิมะ และไม่ทับหิมะ
{
  const c = 64, s: Rgba = { w: c * 3, h: c, data: new Uint8Array(c * 3 * c * 4) };
  const set = (f: number, x: number, y: number, v: number[]) => s.data.set([...v, 255], (y * s.w + f * c + x) * 4);
  for (const f of [0, 1, 2]) for (let y = 14; y < 60; y++) for (let x = 8; x < 56; x++) {
    const win = x >= 36 && x < 46 && y >= 34 && y < 44, Y = f === 1 ? y - 3 : y, roof = y < 26;
    set(f, x, Y, roof ? (f === 1 ? [236, 242, 248] : [120 + (x % 5) * 4, 70, 50]) : win ? (f === 2 ? [250, 214, 110] : [50, 60, 80]) : [150 + ((x * 7 + y * 3) % 5) * 6, 110, 80]);
  }
  const n = addNightSnow(s, c), at = (x: number, y: number) => n.sheet.data[(y * n.sheet.w + 3 * c + x) * 4]!;
  check(n.dy === -3 && n.dx === 0, `หาตำแหน่งภาพหิมะที่เลื่อนได้ (${n.dx}, ${n.dy})`);
  check(at(40, 35) === 250 && at(40, 42) === 150 + ((40 * 7 + 45 * 3) % 5) * 6, "ไฟลงตรงหน้าต่าง ไม่เหลื่อม");
  check(at(20, 15) === 236 && n.lit === 100, "หิมะบนหลังคาไม่โดนทับ");
}
for (const w of res.warnings) console.log(`⚠️  ${w}`);
console.log(`\n${pass}/${pass + fail} ผ่าน · ดูภาพ: art/inbox/try-pixelized-preview.png`);
process.exit(fail ? 1 : 0);
