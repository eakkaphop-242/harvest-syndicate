import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { BottomStyle, ClothingColor, ShoeColor, ShoeStyle, TopStyle } from "../../shared/protocol.js";
import {
  CLOTHING_COLOR_LUTS,
  MASTER_FABRIC_RAMP,
  MASTER_SHOE_RAMP,
  MASTER_SKIN_RAMP,
  SHOE_COLOR_LUTS,
  hexToRgb,
  swapRgbaPalette,
} from "./character-palettes.js";

const CHAR_DIR = resolve(process.cwd(), "public/game/sprites/characters");
const PALETTE_JSON = resolve(CHAR_DIR, "palettes/clothing-and-shoes.json");

const SKIN_SET = new Set(MASTER_SKIN_RAMP.map((h) => hexToRgb(h).join(",")));

describe("player fashion tops (#247) and lower-body/shoes (#248)", () => {
  it("all 6 tops, 3 bottoms, and 4 shoes are 384×256, hard alpha, magenta-free, skin-free, and populated across all 24 cells", async () => {
    const sheets: string[] = [
      ...TopStyle.options.map((s) => `tops/${s}.png`),
      ...BottomStyle.options.map((s) => `bottoms/${s}.png`),
      ...ShoeStyle.options.map((s) => `shoes/${s}.png`),
    ];
    expect(sheets).toHaveLength(13);

    for (const rel of sheets) {
      const { data, info } = await sharp(resolve(CHAR_DIR, rel))
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });

      expect(info.width, rel).toBe(384);
      expect(info.height, rel).toBe(256);

      let semiAlpha = 0;
      let magentaPx = 0;
      let skinBleed = 0;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i]!, g = data[i + 1]!, b = data[i + 2]!, a = data[i + 3]!;
        if (a !== 0 && a !== 255) semiAlpha++;
        if (a === 255) {
          if (r > 170 && b > 170 && g < 100 && r - g > 80 && b - g > 80) magentaPx++;
          if (SKIN_SET.has(`${r},${g},${b}`)) skinBleed++;
        }
      }
      expect(semiAlpha, `${rel} semi-alpha`).toBe(0);
      expect(magentaPx, `${rel} magenta`).toBe(0);
      expect(skinBleed, `${rel} skin bleed`).toBe(0);

      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 6; col++) {
          let opaque = 0;
          for (let y = 0; y < 64; y++) {
            for (let x = 0; x < 64; x++) {
              if (data[((row * 64 + y) * 384 + col * 64 + x) * 4 + 3] === 255) opaque++;
            }
          }
          expect(opaque, `${rel} cell (${row},${col})`).toBeGreaterThan(10);
        }
      }
    }
  });

  it("clothing-and-shoes.json matches TS LUTs and protocol.ts, and swaps fabric/shoe colors without touching accents", () => {
    const json = JSON.parse(readFileSync(PALETTE_JSON, "utf8")) as {
      masterFabricRamp: string[];
      clothingColors: Record<string, string[]>;
      masterShoeRamp: string[];
      shoeColors: Record<string, string[]>;
    };

    expect(json.masterFabricRamp).toEqual([...MASTER_FABRIC_RAMP]);
    expect(json.masterShoeRamp).toEqual([...MASTER_SHOE_RAMP]);
    expect(Object.keys(json.clothingColors).sort()).toEqual([...ClothingColor.options].sort());
    expect(Object.keys(json.shoeColors).sort()).toEqual([...ShoeColor.options].sort());

    for (const c of ClothingColor.options) {
      expect(json.clothingColors[c]).toEqual([...CLOTHING_COLOR_LUTS[c]]);
    }
    for (const c of ShoeColor.options) {
      expect(json.shoeColors[c]).toEqual([...SHOE_COLOR_LUTS[c]]);
    }

    // Swapping fabric midtone to blue leaves brass button (#D8A844) untouched
    const fabMid = hexToRgb(MASTER_FABRIC_RAMP[1]);
    const blueMid = hexToRgb(CLOTHING_COLOR_LUTS.blue[1]);
    const pixels = new Uint8ClampedArray([
      fabMid[0], fabMid[1], fabMid[2], 255,
      216, 168, 68, 255,
    ]);
    expect(swapRgbaPalette(pixels, MASTER_FABRIC_RAMP, CLOTHING_COLOR_LUTS.blue)).toBe(1);
    expect([...pixels.slice(0, 4)]).toEqual([blueMid[0], blueMid[1], blueMid[2], 255]);
    expect([...pixels.slice(4, 8)]).toEqual([216, 168, 68, 255]);
  });
});
