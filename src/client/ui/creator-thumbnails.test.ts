import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  BottomStyle,
  Glasses,
  HairStyle,
  Headwear,
  ShoeStyle,
  TopStyle,
} from "../../shared/protocol.js";
import {
  CREATOR_THUMBNAILS,
  CREATOR_THUMBNAIL_CELL_HEIGHT,
  CREATOR_THUMBNAIL_CELL_WIDTH,
  CREATOR_THUMBNAIL_VIEW_Y_OFFSET,
  getThumbnailCoord,
} from "./creator-thumbnails.js";

const ATLAS_PNG = resolve(process.cwd(), "public/game/sprites/characters/creator-option-thumbnails.png");
const ATLAS_JSON = resolve(process.cwd(), "public/game/sprites/characters/creator-option-thumbnails.json");

describe("creator option thumbnails (#249)", () => {
  it("maps every non-none catalog option in protocol.ts without duplicates", () => {
    const expected: Record<keyof typeof CREATOR_THUMBNAILS, readonly string[]> = {
      hairStyle: HairStyle.options,
      headwear: Headwear.options.filter((v) => v !== "none"),
      glasses: Glasses.options.filter((v) => v !== "none"),
      topStyle: TopStyle.options,
      bottomStyle: BottomStyle.options,
      shoeStyle: ShoeStyle.options,
    };

    const usedCells = new Set<string>();
    let total = 0;

    for (const [slot, keys] of Object.entries(expected) as [keyof typeof CREATOR_THUMBNAILS, readonly string[]][]) {
      expect(Object.keys(CREATOR_THUMBNAILS[slot]).sort()).toEqual([...keys].sort());
      for (const key of keys) {
        const coord = getThumbnailCoord(slot, key);
        expect(coord).not.toBeNull();
        const cellId = `${coord!.row},${coord!.col}`;
        expect(usedCells.has(cellId)).toBe(false);
        usedCells.add(cellId);
        total++;
      }
    }

    expect(total).toBe(29);
    expect(getThumbnailCoord("headwear", "none")).toBeNull();
    expect(getThumbnailCoord("glasses", "none")).toBeNull();
  });

  it("matches manifest JSON and valid 96×480 hard-alpha PNG with blank unused cells", async () => {
    const manifest = JSON.parse(readFileSync(ATLAS_JSON, "utf8")) as {
      width: number;
      height: number;
      columns: number;
      rows: number;
      cellWidth: number;
      cellHeight: number;
      cells: { row: number; col: number; slot: keyof typeof CREATOR_THUMBNAILS; key: string }[];
      blankCells: { row: number; col: number }[];
    };

    expect(manifest.width).toBe(96);
    expect(manifest.height).toBe(480);
    expect(manifest.cellWidth).toBe(CREATOR_THUMBNAIL_CELL_WIDTH);
    expect(manifest.cellHeight).toBe(CREATOR_THUMBNAIL_CELL_HEIGHT);
    expect(manifest.cells).toHaveLength(29);
    expect(manifest.blankCells).toHaveLength(1);

    for (const cell of manifest.cells) {
      expect(getThumbnailCoord(cell.slot, cell.key)).toEqual({ row: cell.row, col: cell.col });
    }

    const { data, info } = await sharp(ATLAS_PNG).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    expect(info.width).toBe(96);
    expect(info.height).toBe(480);

    // Every pixel must have hard binary alpha (0 or 255 — no anti-aliased semi-alpha)
    let semiAlpha = 0;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] !== 0 && data[i] !== 255) semiAlpha++;
    }
    expect(semiAlpha).toBe(0);

    // Populated cells must have pixels strictly inside the 38px view window
    for (const cell of manifest.cells) {
      let count = 0;
      let outOfWindow = 0;
      for (let y = 0; y < 48; y++) {
        for (let x = 0; x < 32; x++) {
          const alpha = data[((cell.row * 48 + y) * 96 + (cell.col * 32 + x)) * 4 + 3];
          if (alpha === 255) {
            count++;
            if (y < CREATOR_THUMBNAIL_VIEW_Y_OFFSET || y >= CREATOR_THUMBNAIL_VIEW_Y_OFFSET + 38) {
              outOfWindow++;
            }
          }
        }
      }
      expect(count).toBeGreaterThan(50);
      expect(outOfWindow).toBe(0);
    }

    // Blank cells must be 100% transparent
    for (const blank of manifest.blankCells) {
      let nonTransparent = 0;
      for (let y = 0; y < 48; y++) {
        for (let x = 0; x < 32; x++) {
          const alpha = data[((blank.row * 48 + y) * 96 + (blank.col * 32 + x)) * 4 + 3];
          if (alpha !== 0) nonTransparent++;
        }
      }
      expect(nonTransparent).toBe(0);
    }
  });
});
