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

const anim = tiles.filter((t) => t.anim).length;
console.log(`ground.png: ${tiles.length} ช่อง (${anim} ช่องขยับ ${FRAMES} เฟรม) · ${OUT}/ground.tsj`);
console.log(`ฤดูอื่น: ${SEASONS.slice(1).map((s) => `${OUT}/ground-${s}.png`).join(" · ")} (ช่องเลขเดียวกัน)`);
console.log(`ดูภาพ: ${INBOX}/ground-sheet-4x.png · ${INBOX}/ground-scene.png · ${INBOX}/ground-scene.gif · น้ำตก ${INBOX}/water-scene.gif / water-scene-winter.png`);
