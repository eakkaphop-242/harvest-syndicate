import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  BottomStyle,
  ClothingColor,
  DEFAULT_CHARACTER_APPEARANCE,
  ShoeColor,
  ShoeStyle,
  TopStyle,
} from "../../shared/protocol.js";
import { getGarmentLayerUrls } from "./character-base-wip-preview.js";
import {
  BOTTOM_LAYER_URLS,
  CLOTHING_COLOR_LUTS,
  GARMENT_ACCENT_COLORS,
  MASTER_FABRIC_RAMP,
  MASTER_SHOE_RAMP,
  MASTER_SKIN_RAMP,
  SHOE_COLOR_LUTS,
  SHOE_LAYER_URLS,
  TOP_LAYER_URLS,
  hexToRgb,
  swapRgbaPalette,
} from "./character-palettes.js";

const CHAR_DIR = resolve(process.cwd(), "public/game/sprites/characters");
const PALETTE_JSON = resolve(CHAR_DIR, "palettes/clothing-and-shoes.json");

const toRgbKey = (hex: `#${string}`) => hexToRgb(hex).join(",");

const ALLOWED_FABRIC_COLORS = new Set([
  ...MASTER_FABRIC_RAMP.map(toRgbKey),
  ...GARMENT_ACCENT_COLORS.map(toRgbKey),
]);

const ALLOWED_SHOE_COLORS = new Set([
  ...MASTER_SHOE_RAMP.map(toRgbKey),
  ...GARMENT_ACCENT_COLORS.map(toRgbKey),
]);

const SKIN_KEYS = new Set(MASTER_SKIN_RAMP.map(toRgbKey));

async function assertGarmentSheet(relPath: string, allowedColors: Set<string>, minOpaquePerCell: number) {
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
    if (!allowedColors.has(key)) unknownColor++;
  }

  expect(semiAlpha, `${relPath} semi-alpha`).toBe(0);
  expect(magentaPx, `${relPath} magenta`).toBe(0);
  expect(skinBleed, `${relPath} skin bleed`).toBe(0);
  expect(unknownColor, `${relPath} unknown indexed color`).toBe(0);

  let emptyCells = 0;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 6; col++) {
      let opaque = 0;
      for (let y = 0; y < 64; y++) {
        const rowBase = ((row * 64 + y) * 384 + col * 64) * 4;
        for (let x = 0; x < 64; x++) {
          if (data[rowBase + x * 4 + 3] === 255) opaque++;
        }
      }
      if (opaque < minOpaquePerCell) emptyCells++;
    }
  }
  expect(emptyCells, `${relPath} cells below ${minOpaquePerCell}px`).toBe(0);
}

describe("player clothing (#247) and bottoms/shoes (#248) master layers", () => {
  it("all 6 tops, 3 bottoms, and 4 shoes are 384×256, binary alpha, indexed to master ramps, and populated in 24/24 cells", async () => {
    for (const style of TopStyle.options) {
      await assertGarmentSheet(`tops/${style}.png`, ALLOWED_FABRIC_COLORS, 60);
    }
    for (const style of BottomStyle.options) {
      await assertGarmentSheet(`bottoms/${style}.png`, ALLOWED_FABRIC_COLORS, 40);
    }
    for (const style of ShoeStyle.options) {
      await assertGarmentSheet(`shoes/${style}.png`, ALLOWED_SHOE_COLORS, 10);
    }
  });

  it("clothing-and-shoes.json matches TS LUTs, protocol.ts enums, z-order URLs, and keeps fixed accents untouched", () => {
    const json = JSON.parse(readFileSync(PALETTE_JSON, "utf8")) as {
      masterFabricRamp: string[];
      clothingColors: Record<string, string[]>;
      masterShoeRamp: string[];
      shoeColors: Record<string, string[]>;
      fixedAccents: string[];
    };

    expect(json.masterFabricRamp).toEqual([...MASTER_FABRIC_RAMP]);
    expect(json.masterShoeRamp).toEqual([...MASTER_SHOE_RAMP]);
    expect(json.fixedAccents).toEqual([...GARMENT_ACCENT_COLORS]);
    expect(Object.keys(json.clothingColors).sort()).toEqual([...ClothingColor.options].sort());
    expect(Object.keys(json.shoeColors).sort()).toEqual([...ShoeColor.options].sort());

    for (const color of ClothingColor.options) {
      expect(json.clothingColors[color]).toEqual([...CLOTHING_COLOR_LUTS[color]]);
    }
    for (const color of ShoeColor.options) {
      expect(json.shoeColors[color]).toEqual([...SHOE_COLOR_LUTS[color]]);
    }

    expect(Object.keys(TOP_LAYER_URLS).sort()).toEqual([...TopStyle.options].sort());
    expect(Object.keys(BOTTOM_LAYER_URLS).sort()).toEqual([...BottomStyle.options].sort());
    expect(Object.keys(SHOE_LAYER_URLS).sort()).toEqual([...ShoeStyle.options].sort());

    expect(getGarmentLayerUrls(DEFAULT_CHARACTER_APPEARANCE)).toEqual([
      "/game/sprites/characters/shoes/boots.png",
      "/game/sprites/characters/bottoms/trousers.png",
      "/game/sprites/characters/tops/workShirt.png",
    ]);

    // Fixed accent pixels (e.g. ivory tee, brass buckle, ivory outline) must stay untouched,
    // while ±1–2 browser color-space dithered master pixels (e.g. #BCB6A4, #BDB7A4) still swap cleanly.
    const fabricMid = hexToRgb(MASTER_FABRIC_RAMP[1]);
    const purpleMid = hexToRgb(CLOTHING_COLOR_LUTS.purple[1]);
    const brass = hexToRgb("#D8A844");
    const ivory = hexToRgb("#F4EEE2");
    const ivoryOut = hexToRgb("#60564C");
    const pixels = new Uint8ClampedArray([
      fabricMid[0], fabricMid[1], fabricMid[2], 255,
      fabricMid[0] - 1, fabricMid[1], fabricMid[2], 255, // #BCB6A4 (-1 R browser drift)
      fabricMid[0], fabricMid[1] + 1, fabricMid[2], 255, // #BDB7A4 (+1 G browser drift)
      brass[0], brass[1], brass[2], 255,
      ivory[0], ivory[1], ivory[2], 255,
      ivoryOut[0], ivoryOut[1], ivoryOut[2], 255,
    ]);
    const replaced = swapRgbaPalette(pixels, MASTER_FABRIC_RAMP, CLOTHING_COLOR_LUTS.purple);
    expect(replaced).toBe(3);
    expect([...pixels.slice(0, 4)]).toEqual([purpleMid[0], purpleMid[1], purpleMid[2], 255]);
    expect([...pixels.slice(4, 8)]).toEqual([purpleMid[0], purpleMid[1], purpleMid[2], 255]);
    expect([...pixels.slice(8, 12)]).toEqual([purpleMid[0], purpleMid[1], purpleMid[2], 255]);
    expect([...pixels.slice(12, 16)]).toEqual([brass[0], brass[1], brass[2], 255]);
    expect([...pixels.slice(16, 20)]).toEqual([ivory[0], ivory[1], ivory[2], 255]);
    expect([...pixels.slice(20, 24)]).toEqual([ivoryOut[0], ivoryOut[1], ivoryOut[2], 255]);
  });
});
