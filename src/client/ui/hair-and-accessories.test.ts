import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_CHARACTER_APPEARANCE,
  Glasses,
  HairColor,
  HairStyle,
  Headwear,
} from "../../shared/protocol.js";
import { getAccessoryLayerUrls } from "./character-base-wip-preview.js";
import {
  GLASSES_LAYER_URLS,
  HAIR_COLOR_LUTS,
  HAIR_LAYER_URLS,
  HEADWEAR_LAYER_URLS,
  MASTER_HAIR_RAMP,
  MASTER_SKIN_RAMP,
  hexToRgb,
  swapRgbaPalette,
} from "./character-palettes.js";

const CHAR_DIR = resolve(process.cwd(), "public/game/sprites/characters");
const HAIR_PALETTE_JSON = resolve(CHAR_DIR, "palettes/hair.json");

const toRgbKey = (hex: `#${string}`) => hexToRgb(hex).join(",");
const HAIR_KEYS = new Set(MASTER_HAIR_RAMP.map(toRgbKey));
const SKIN_KEYS = new Set(MASTER_SKIN_RAMP.map(toRgbKey));

async function inspectSheet(
  relPath: string,
  opts: { allowedColors?: Set<string>; minOpaquePerCell: number; blankBackRow?: boolean },
) {
  const { data, info } = await sharp(resolve(CHAR_DIR, relPath))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  expect(info.width, `${relPath} width`).toBe(384);
  expect(info.height, `${relPath} height`).toBe(256);

  let semiAlpha = 0;
  let magentaPx = 0;
  let skinBleed = 0;
  let unknownColor = 0;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i]!;
    const g = data[i + 1]!;
    const b = data[i + 2]!;
    const a = data[i + 3]!;
    if (a !== 0 && a !== 255) semiAlpha++;
    if (a !== 255) continue;

    if (r > 170 && b > 170 && g < 100 && r - g > 80 && b - g > 80) magentaPx++;
    const key = `${r},${g},${b}`;
    if (SKIN_KEYS.has(key)) skinBleed++;
    if (opts.allowedColors && !opts.allowedColors.has(key)) unknownColor++;
  }

  expect(semiAlpha, `${relPath} semi-alpha`).toBe(0);
  expect(magentaPx, `${relPath} magenta`).toBe(0);
  expect(skinBleed, `${relPath} skin bleed`).toBe(0);
  expect(unknownColor, `${relPath} unknown color`).toBe(0);

  let badCells = 0;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 6; col++) {
      let opaque = 0;
      for (let y = 0; y < 64; y++) {
        const rowBase = ((row * 64 + y) * 384 + col * 64) * 4;
        for (let x = 0; x < 64; x++) {
          if (data[rowBase + x * 4 + 3] === 255) opaque++;
        }
      }
      if (opts.blankBackRow && row === 1) {
        if (opaque !== 0) badCells++;
      } else if (opaque < opts.minOpaquePerCell) {
        badCells++;
      }
    }
  }
  expect(badCells, `${relPath} invalid cell population`).toBe(0);
}

describe("player hair (#246) and headwear/glasses (#245) layers", () => {
  it("all 6 hair, 5 headwear, and 3 glasses sheets are 384×256, binary alpha, magenta-free, and properly populated", async () => {
    for (const style of HairStyle.options) {
      await inspectSheet(`hair/${style}.png`, { allowedColors: HAIR_KEYS, minOpaquePerCell: 80 });
    }
    for (const hat of Headwear.options) {
      if (hat === "none") continue;
      await inspectSheet(`headwear/${hat}.png`, { minOpaquePerCell: 30 });
    }
    for (const gl of Glasses.options) {
      if (gl === "none") continue;
      await inspectSheet(`glasses/${gl}.png`, { minOpaquePerCell: 8, blankBackRow: true });
    }
  });

  it("hair.json matches TS LUTs and protocol.ts, and getAccessoryLayerUrls respects none options", () => {
    const json = JSON.parse(readFileSync(HAIR_PALETTE_JSON, "utf8")) as {
      masterHairRamp: string[];
      hairColors: Record<string, string[]>;
    };

    expect(json.masterHairRamp).toEqual([...MASTER_HAIR_RAMP]);
    expect(Object.keys(json.hairColors).sort()).toEqual([...HairColor.options].sort());
    for (const color of HairColor.options) {
      expect(json.hairColors[color]).toEqual([...HAIR_COLOR_LUTS[color]]);
    }

    expect(Object.keys(HAIR_LAYER_URLS).sort()).toEqual([...HairStyle.options].sort());
    expect(Object.keys(HEADWEAR_LAYER_URLS).sort()).toEqual(
      Headwear.options.filter((v) => v !== "none").sort(),
    );
    expect(Object.keys(GLASSES_LAYER_URLS).sort()).toEqual(
      Glasses.options.filter((v) => v !== "none").sort(),
    );

    expect(
      getAccessoryLayerUrls({
        ...DEFAULT_CHARACTER_APPEARANCE,
        hairStyle: "ponytail",
        glasses: "none",
        headwear: "none",
      }),
    ).toEqual({
      hairUrl: "/game/sprites/characters/hair/ponytail.png",
      glassesUrl: null,
      headwearUrl: null,
    });

    expect(
      getAccessoryLayerUrls({
        ...DEFAULT_CHARACTER_APPEARANCE,
        hairStyle: "braid",
        glasses: "round",
        headwear: "strawHat",
      }),
    ).toEqual({
      hairUrl: "/game/sprites/characters/hair/braid.png",
      glassesUrl: "/game/sprites/characters/glasses/round.png",
      headwearUrl: "/game/sprites/characters/headwear/strawHat.png",
    });

    const hairMid = hexToRgb(MASTER_HAIR_RAMP[1]);
    const pinkMid = hexToRgb(HAIR_COLOR_LUTS.pink[1]);
    const px = new Uint8ClampedArray([hairMid[0], hairMid[1], hairMid[2], 255]);
    expect(swapRgbaPalette(px, MASTER_HAIR_RAMP, HAIR_COLOR_LUTS.pink)).toBe(1);
    expect([...px]).toEqual([pinkMid[0], pinkMid[1], pinkMid[2], 255]);
  });

  it("all hair, headwear, and glasses shift in lockstep with head bobbing on walk passing frames (c3/c5)", async () => {
    const checkFiles = [
      ...HairStyle.options.map((s) => `hair/${s}.png`),
      ...Headwear.options.filter((v) => v !== "none").map((s) => `headwear/${s}.png`),
      ...Glasses.options.filter((v) => v !== "none").map((s) => `glasses/${s}.png`),
    ];
    for (const relPath of checkFiles) {
      const { data } = await sharp(resolve(CHAR_DIR, relPath))
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });

      // Row 0 Front: col 3 and col 5 must equal col 0 shifted up by -1px (dy = -1)
      let mismatch = 0;
      for (const col of [3, 5]) {
        for (let y = 1; y < 64; y++) {
          for (let x = 0; x < 64; x++) {
            const a0 = data[(y * 384 + x) * 4 + 3];
            const a1 = data[((y - 1) * 384 + col * 64 + x) * 4 + 3];
            if (a0 !== a1) mismatch++;
          }
        }
      }
      expect(mismatch, `${relPath} Front walk bob (c3/c5 dy=-1)`).toBe(0);
    }
  });
});
