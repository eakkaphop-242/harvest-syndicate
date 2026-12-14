/**
 * pnpm tiles — สร้าง tileset พื้นจาก art/ground.json
 *   → public/game/tiles/ground.png + ground.tsj (Tiled: แปรง Terrain "ground")
 *   → art/inbox/ground-sheet-4x.png (ดูทุกช่อง) + art/inbox/ground-scene.gif / .png (ฉากตัวอย่างกับผัก + บ้านถ้ามี)
 */
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import sharp from "sharp";
import { readImage, writePng } from "./lib/image-io.js";
import { preview, type Rgba } from "./lib/pixelize.js";
import { FRAMES, FRAME_MS, SEASONS, T, blank, blit, buildTileset, parseGround, resolveCell, sheet, tsj, type Terrain, type TileInfo } from "./lib/tiles.js";

const PALETTE = "art/ground.json";
const OUT = "public/game/tiles";
const INBOX = "art/inbox";

const json = JSON.parse(readFileSync(PALETTE, "utf8"));
const pal = parseGround(json);
const tiles = buildTileset(pal);
mkdirSync(OUT, { recursive: true });
await writePng(`${OUT}/ground.png`, sheet(tiles));
writeFileSync(`${OUT}/ground.tsj`, JSON.stringify(tsj(tiles, pal, "ground.png"), null, 1) + "\n");
await writePng(`${INBOX}/ground-sheet-4x.png`, preview(sheet(tiles), 4, T));
// ฤดูอื่น: ช่องเลขเดียวกันทุกช่อง (แมพไม่ต้องแก้) — client สลับภาพ ground-<ฤดู>.png ตามฤดู
const seasonTiles: Record<string, TileInfo[]> = { spring: tiles };
for (const s of SEASONS.slice(1)) {
  seasonTiles[s] = buildTileset(parseGround(json, s));
  if (seasonTiles[s].length !== tiles.length) throw new Error(`${s}: จำนวนช่องไม่เท่าใบไม้ผลิ`);
  await writePng(`${OUT}/ground-${s}.png`, sheet(seasonTiles[s]));
}

// ---------- ฉากตัวอย่าง 24×18 ช่อง ----------
const W = 24, H = 18;
const hash = (i: number, j: number) => (((i * 73856093) ^ (j * 19349663)) >>> 0) % 1000;
function corner(i: number, j: number): Terrain {
  const shore = 12 + (Math.floor(i / 5) % 2);
  if (j >= shore + 4) return "sea";
  if (j >= shore + 2) return "shallow";
  if (j >= shore) return "sand";
  if (i >= 12 && i <= 22 && j >= 2 && j <= 9) return "dirt";
  if ((j === 6 || j === 7) && i <= 10) return "path";
  if ((i === 4 || i === 5) && j >= 6 && j <= 9) return "path";
  return "grass";
}
async function scene(tiles: TileInfo[], frame: number, sprites: { img: Rgba; x: number; y: number; sx?: number; sw?: number; sh?: number }[]) {
  const img = blank(W * T, H * T);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      let id = resolveCell(tiles, [corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)], hash(i, j));
      const t: TileInfo = tiles[id];
      if (t.anim) id = t.anim[frame];
      blit(img, tiles[id].img, i * T, j * T);
    }
  for (const s of sprites) blit(img, s.img, s.x, s.y, s.sx ?? 0, 0, s.sw ?? s.img.w, s.sh ?? s.img.h);
  return img;
}

const tilled = tiles.find((t) => t.name === "tilled")!.img;
const wet = tiles.find((t) => t.name === "tilled-wet")!.img;
const fert = tiles.find((t) => t.name === "tilled-fertilized")!.img;
const fertWet = tiles.find((t) => t.name === "tilled-wet-fertilized")!.img;
const sprites: Parameters<typeof scene>[1] = [];
for (let y = 3; y <= 8; y++)
  for (let x = 13; x <= 21; x++) if (y !== 5) sprites.push({ img: y >= 7 ? (x < 17 ? fert : fertWet) : (x + y) % 3 ? wet : tilled, x: x * T, y: y * T });
const crops = ["green-onion", "cabbage"].map((c) => `public/game/sprites/crops/${c}-stages.png`).filter(existsSync);
for (const [k, file] of crops.entries()) {
  const img = await readImage(file);
  const frames = Math.floor(img.w / T);
  for (let row = 0; row < 2; row++)
    for (let x = 13; x <= 21; x++) {
      const y = 3 + k * 3 + row;
      sprites.push({ img, x: x * T, y: y * T + T - img.h, sx: ((x - 13 + row) % frames) * T, sw: T, sh: img.h });
    }
}
const house = `${INBOX}/house-224x160.png`;
if (existsSync(house)) sprites.push({ img: await readImage(house), x: 1 * T, y: 1 * T });

const frames: Rgba[] = [];
for (let f = 0; f < FRAMES; f++) frames.push(await scene(tiles, f, sprites));
for (const s of SEASONS.slice(1)) await writePng(`${INBOX}/ground-scene-${s}.png`, preview(await scene(seasonTiles[s], 0, sprites), 2, W * T));
await writePng(`${INBOX}/ground-scene.png`, preview(frames[0], 2, W * T));
const big = frames.map((f) => preview(f, 2, W * T));
const strip = Buffer.concat(big.map((f) => Buffer.from(f.data)));
await sharp(strip, { raw: { width: big[0].w, height: big[0].h * FRAMES, channels: 4, pageHeight: big[0].h } as never })
  .gif({ delay: Array(FRAMES).fill(FRAME_MS), loop: 0 })
  .toFile(`${INBOX}/ground-scene.gif`);

// ---------- ฉากน้ำตก + แม่น้ำ 10×10 (มติน้ำ 2026-12-11) ----------
const RW = 10, RH = 10;
function riverCorner(i: number, j: number): Terrain {
  if (j >= 7 && j <= 9) return i >= 2 && i <= 8 ? "shallow" : "grass";
  if (j > 9) return i >= 4 && i <= 6 ? "shallow" : "grass";
  return i >= 4 && i <= 6 ? "shallow" : "grass";
}
const fallAt = (i: number, j: number) => (i === 4 || i === 5) && j <= 3 ? ["top", "body", "body", "foam"][j] : undefined;
function waterScene(ts: TileInfo[], frame: number) {
  const img = blank(RW * T, RH * T);
  for (let j = 0; j < RH; j++)
    for (let i = 0; i < RW; i++) {
      const part = fallAt(i, j);
      let id = part
        ? ts.findIndex((t) => t.name === `waterfall-${part}`)
        : resolveCell(ts, [riverCorner(i, j), riverCorner(i + 1, j), riverCorner(i + 1, j + 1), riverCorner(i, j + 1)], hash(i, j));
      if (ts[id].anim) id = ts[id].anim![frame];
      blit(img, ts[id].img, i * T, j * T);
    }
  return img;
}
const wf = [];
for (let f = 0; f < FRAMES; f++) wf.push(preview(waterScene(tiles, f), 3, RW * T));
await sharp(Buffer.concat(wf.map((f) => Buffer.from(f.data))), { raw: { width: wf[0].w, height: wf[0].h * FRAMES, channels: 4, pageHeight: wf[0].h } as never })
  .gif({ delay: Array(FRAMES).fill(FRAME_MS), loop: 0 })
  .toFile(`${INBOX}/water-scene.gif`);
await writePng(`${INBOX}/water-scene.png`, wf[0]);
await writePng(`${INBOX}/water-scene-winter.png`, preview(waterScene(seasonTiles.winter, 0), 3, RW * T));

// ---------- ฉากสองระดับ 20×14: หน้าผา+น้ำตก (ซ้าย) · กำแพงเมือง+บันได (ขวา) (มติผังเมือง 2026-12-14) ----------
const LW = 20, LH = 14;
function levelCorner(i: number, j: number): Terrain {
  if (i >= 3 && i <= 5 && j <= 10) return "shallow";
  if (i >= 2 && i <= 7 && j >= 8 && j <= 10) return "shallow";
  if (i >= 12 && i <= 18 && j >= 1 && j <= 3) return "path";
  if (i >= 13 && i <= 17 && j >= 3) return "path";
  return "grass";
}
function levelScene(ts: TileInfo[], frame: number) {
  const img = blank(LW * T, LH * T);
  const by = (name: string) => { const i = ts.findIndex((t) => t.name === name); if (i < 0) throw new Error(`ไม่มีช่อง ${name}`); return i; };
  const draw = (id: number, i: number, j: number) => blit(img, ts[ts[id].anim ? ts[id].anim![frame] : id].img, i * T, j * T);
  for (let j = 0; j < LH; j++)
    for (let i = 0; i < LW; i++) draw(resolveCell(ts, [levelCorner(i, j), levelCorner(i + 1, j), levelCorner(i + 1, j + 1), levelCorner(i, j + 1)], hash(i, j)), i, j);
  const rows = ["top", "body", "base"];
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i <= 8; i++) draw(by(i === 3 || i === 4 ? `waterfall-${["top", "body", "foam"][r]}` : `cliff-${rows[r]}-${i === 8 ? "r" : "m"}`), i, 4 + r);
    for (let i = 11; i <= 19; i++) draw(by(i >= 14 && i <= 15 ? `stairs-${rows[r]}-${i === 14 ? "l" : "r"}` : `wall-${rows[r]}-${i === 11 ? "l" : "m"}`), i, 4 + r);
  }
  for (let j = 0; j < 4; j++) { draw(by("cliff-edge-e"), 8, j); draw(by(j === 0 ? "wall-edge-nw" : "wall-edge-w"), 11, j); }
  for (let i = 12; i <= 19; i++) draw(by("wall-edge-n"), i, 0);
  return img;
}
await writePng(`${INBOX}/level-scene.png`, preview(levelScene(tiles, 0), 2, LW * T));
await writePng(`${INBOX}/level-scene-winter.png`, preview(levelScene(seasonTiles.winter, 0), 2, LW * T));

// ---------- ฉากคลองในเมือง 18×12 + จำลองแสง (กลางวัน/เย็น/กลางคืน) ----------
const CW = 18, CH = 12;
const canalAt = (i: number, j: number) => (j >= 4 && j <= 6) || (i >= 11 && i <= 13 && j >= 4);
const bankAt = (i: number, j: number): Terrain => (j <= 1 || i <= 1 || (i >= 15 && j >= 8) ? "grass" : "path");
function canalScene(ts: TileInfo[], frame: number) {
  const img = blank(CW * T, CH * T);
  const draw = (t: TileInfo, i: number, j: number) => blit(img, t.anim ? ts[t.anim[frame]].img : t.img, i * T, j * T);
  for (let j = 0; j < CH; j++)
    for (let i = 0; i < CW; i++) {
      draw(ts[resolveCell(ts, [bankAt(i, j), bankAt(i + 1, j), bankAt(i + 1, j + 1), bankAt(i, j + 1)], hash(i, j))], i, j);
      const c = [canalAt(i, j), canalAt(i + 1, j), canalAt(i + 1, j + 1), canalAt(i, j + 1)].map((v) => (v ? 0 : 1)).join("");
      if (c !== "1111") draw(ts.find((t) => t.name === `canal-${c}`)!, i, j);
    }
  return img;
}
/** จำลองสิ่งที่ client จะทำ (tint ทั้งจอ + จุดแสง + แสงทอดบนน้ำ) — ใช้ดูว่า palette ยังอ่านออกตอนมืด ไม่ใช่โค้ดเกม */
const LAMPS: [number, number][] = [[4.5 * T, 3.1 * T], [9.5 * T, 3.1 * T], [15 * T, 3.1 * T], [8 * T, 8 * T]];
function lit(src: Rgba, tint: [number, number, number], glow: number): Rgba {
  const out = blank(src.w, src.h);
  for (let y = 0; y < src.h; y++)
    for (let x = 0; x < src.w; x++) {
      const i = (y * src.w + x) * 4;
      const onWater = src.data[i + 2] > src.data[i] + 25 && src.data[i + 1] > src.data[i] + 20;
      let l = 0, streak = 0;
      const dither = (((x * 5 + y * 3) % 8) / 8 - 0.5) * 0.16; // ขอบวงแสงแตกเป็นจุด ไม่เป็นเส้นคม
      for (const [lx, ly] of LAMPS) {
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
await writePng(`${INBOX}/canal-scene.png`, preview(canalScene(tiles, 0), 2, CW * T));
await writePng(`${INBOX}/canal-scene-evening.png`, preview(lit(canalScene(tiles, 0), [1.05, 0.82, 0.68], 0.25), 2, CW * T));
await writePng(`${INBOX}/canal-scene-night.png`, preview(lit(canalScene(tiles, 0), [0.36, 0.42, 0.66], 0.85), 2, CW * T));
await writePng(`${INBOX}/canal-scene-winter.png`, preview(canalScene(seasonTiles.winter, 0), 2, CW * T));

const anim = tiles.filter((t) => t.anim).length;
console.log(`ground.png: ${tiles.length} ช่อง (${anim} ช่องขยับ ${FRAMES} เฟรม) · ${OUT}/ground.tsj`);
console.log(`ฤดูอื่น: ${SEASONS.slice(1).map((s) => `${OUT}/ground-${s}.png`).join(" · ")} (ช่องเลขเดียวกัน)`);
console.log(`ดูภาพ: ${INBOX}/ground-sheet-4x.png · ${INBOX}/ground-scene.png · ${INBOX}/ground-scene.gif · น้ำตก ${INBOX}/water-scene.gif / water-scene-winter.png · สองระดับ ${INBOX}/level-scene.png / level-scene-winter.png · คลอง+แสง ${INBOX}/canal-scene.png / -evening / -night / -winter`);
