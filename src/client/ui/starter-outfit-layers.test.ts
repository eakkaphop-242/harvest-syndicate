import { resolve } from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { DEFAULT_CHARACTER_APPEARANCE } from "../../shared/protocol.js";
import { getActiveStarterLayers } from "./character-base-wip-preview.js";

const CHAR_DIR = resolve(process.cwd(), "public/game/sprites/characters");

const STARTER_FILES = [
  "starter-farmer-shirt.png",
  "starter-farmer-overall-bib.png",
  "starter-farmer-trousers.png",
  "starter-farmer-boots.png",
] as const;

describe("starter farmer outfit layers (#241)", () => {
  it("each layer PNG is 192×256, hard binary alpha, magenta-free, and populated across all 12 64×64 cells", async () => {
    for (const file of STARTER_FILES) {
      const { data, info } = await sharp(resolve(CHAR_DIR, file))
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });

      expect(info.width).toBe(192);
      expect(info.height).toBe(256);

      let semiAlpha = 0;
      let magentaPixels = 0;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i]!, g = data[i + 1]!, b = data[i + 2]!, a = data[i + 3]!;
        if (a !== 0 && a !== 255) semiAlpha++;
        if (a === 255 && r > 170 && b > 170 && g < 100 && r - g > 80 && b - g > 80) {
          magentaPixels++;
        }
      }
      expect(semiAlpha, `${file} semi-alpha`).toBe(0);
      expect(magentaPixels, `${file} magenta`).toBe(0);

      // All 4 directions × 3 poses must have opaque garment pixels inside their 64×64 cell
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 3; col++) {
          let opaque = 0;
          for (let y = 0; y < 64; y++) {
            for (let x = 0; x < 64; x++) {
              const a = data[((row * 64 + y) * 192 + (col * 64 + x)) * 4 + 3];
              if (a === 255) opaque++;
            }
          }
          expect(opaque, `${file} cell (${row},${col})`).toBeGreaterThan(20);
        }
      }
    }
  });

  it("activates starter outfit overlay layers in correct z-order for matching appearance options", () => {
    expect(getActiveStarterLayers(DEFAULT_CHARACTER_APPEARANCE)).toEqual([
      "/game/sprites/characters/starter-farmer-boots.png",
      "/game/sprites/characters/starter-farmer-trousers.png",
      "/game/sprites/characters/starter-farmer-shirt.png",
    ]);

    expect(
      getActiveStarterLayers({
        ...DEFAULT_CHARACTER_APPEARANCE,
        topStyle: "overalls",
      }),
    ).toEqual([
      "/game/sprites/characters/starter-farmer-boots.png",
      "/game/sprites/characters/starter-farmer-trousers.png",
      "/game/sprites/characters/starter-farmer-shirt.png",
      "/game/sprites/characters/starter-farmer-overall-bib.png",
    ]);
  });
});
