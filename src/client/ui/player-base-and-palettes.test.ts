import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { EyeColor, SkinTone } from "../../shared/protocol.js";
import {
  EYE_COLOR_LUTS,
  MASTER_EYE_RAMP,
  MASTER_SKIN_RAMP,
  SKIN_TONE_LUTS,
  hexToRgb,
  swapRgbaPalette,
} from "./character-palettes.js";

const CHAR_DIR = resolve(process.cwd(), "public/game/sprites/characters");
const PALETTE_JSON = resolve(CHAR_DIR, "palettes/skin-and-eyes.json");

const ALLOWED_BODY_COLORS = new Set([
  // Master skin ramp (4)
  "251,200,159",
  "243,178,130",
  "217,142,103",
  "107,43,51",
  // Non-swappable eye structure (3)
  "62,35,38",
  "255,255,255",
  "212,218,230",
  // Non-swappable undergarments (4)
  "95,81,83",
  "75,62,66",
  "58,45,52",
  "40,30,39",
]);

const SKIN_COLOR_SET = new Set(["251,200,159", "243,178,130", "217,142,103", "107,43,51"]);
const EYE_COLOR_SET = new Set(["139,75,50", "78,41,17"]);

describe("player base body (#243) and skin/eye palettes (#244)", () => {
  it("player-base-body.png is 384×256, hard binary alpha, 11 indexed colors, and 24 unique frames (6/6 per row)", async () => {
    const { data, info } = await sharp(resolve(CHAR_DIR, "player-base-body.png"))
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    expect(info.width).toBe(384);
    expect(info.height).toBe(256);

    let semiAlpha = 0;
    let unknownColor = 0;
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3]!;
      if (a !== 0 && a !== 255) semiAlpha++;
      if (a === 255) {
        const key = `${data[i]},${data[i + 1]},${data[i + 2]}`;
        if (!ALLOWED_BODY_COLORS.has(key)) unknownColor++;
      }
    }
    expect(semiAlpha).toBe(0);
    expect(unknownColor).toBe(0);

    // Every direction row must have 6 genuinely distinct frames
    for (let row = 0; row < 4; row++) {
      const frameHashes = new Set<string>();
      for (let col = 0; col < 6; col++) {
        let opaque = 0;
        const cell = Buffer.alloc(64 * 64 * 4);
        for (let y = 0; y < 64; y++) {
          const srcOffset = ((row * 64 + y) * 384 + col * 64) * 4;
          data.copy(cell, y * 64 * 4, srcOffset, srcOffset + 64 * 4);
          for (let x = 0; x < 64; x++) {
            if (data[srcOffset + x * 4 + 3] === 255) opaque++;
          }
        }
        expect(opaque, `body cell (${row},${col})`).toBeGreaterThan(400);
        frameHashes.add(cell.toString("base64"));
      }
      expect(frameHashes.size, `row ${row} unique frames`).toBe(6);
    }
  });

  it("player-base-arms-front.png is 384×256, uses ONLY Master Skin Ramp, populated on side rows 2–3", async () => {
    const { data, info } = await sharp(resolve(CHAR_DIR, "player-base-arms-front.png"))
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    expect(info.width).toBe(384);
    expect(info.height).toBe(256);

    let semiAlpha = 0;
    let nonSkin = 0;
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3]!;
      if (a !== 0 && a !== 255) semiAlpha++;
      if (a === 255 && !SKIN_COLOR_SET.has(`${data[i]},${data[i + 1]},${data[i + 2]}`)) nonSkin++;
    }
    expect(semiAlpha).toBe(0);
    expect(nonSkin).toBe(0);

    for (let row = 2; row < 4; row++) {
      for (let col = 0; col < 6; col++) {
        let opaque = 0;
        for (let y = 0; y < 64; y++) {
          for (let x = 0; x < 64; x++) {
            if (data[((row * 64 + y) * 384 + col * 64 + x) * 4 + 3] === 255) opaque++;
          }
        }
        expect(opaque, `arms-front cell (${row},${col})`).toBeGreaterThan(20);
      }
    }
  });

  it("player-eyes.png is 384×256, uses ONLY 2-shade Master Eye Ramp, and is blank on Back row 1", async () => {
    const { data, info } = await sharp(resolve(CHAR_DIR, "player-eyes.png"))
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    expect(info.width).toBe(384);
    expect(info.height).toBe(256);

    let semiAlpha = 0;
    let nonEye = 0;
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3]!;
      if (a !== 0 && a !== 255) semiAlpha++;
      if (a === 255 && !EYE_COLOR_SET.has(`${data[i]},${data[i + 1]},${data[i + 2]}`)) nonEye++;
    }
    expect(semiAlpha).toBe(0);
    expect(nonEye).toBe(0);

    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 6; col++) {
        let opaque = 0;
        for (let y = 0; y < 64; y++) {
          for (let x = 0; x < 64; x++) {
            if (data[((row * 64 + y) * 384 + col * 64 + x) * 4 + 3] === 255) opaque++;
          }
        }
        if (row === 1) {
          expect(opaque, `back row (${row},${col}) must have no eyes`).toBe(0);
        } else {
          expect(opaque, `eyes cell (${row},${col})`).toBeGreaterThanOrEqual(4);
        }
      }
    }
  });

  it("skin-and-eyes.json matches TS LUTs and protocol.ts, and swapRgbaPalette leaves sclera/undergarments untouched", () => {
    const json = JSON.parse(readFileSync(PALETTE_JSON, "utf8")) as {
      masterSkinRamp: string[];
      skinTones: Record<string, string[]>;
      masterEyeRamp: string[];
      eyeColors: Record<string, string[]>;
    };

    expect(json.masterSkinRamp).toEqual([...MASTER_SKIN_RAMP]);
    expect(json.masterEyeRamp).toEqual([...MASTER_EYE_RAMP]);
    expect(Object.keys(json.skinTones).sort()).toEqual([...SkinTone.options].sort());
    expect(Object.keys(json.eyeColors).sort()).toEqual([...EyeColor.options].sort());

    for (const tone of SkinTone.options) {
      expect(json.skinTones[tone]).toEqual([...SKIN_TONE_LUTS[tone]]);
    }
    for (const color of EyeColor.options) {
      expect(json.eyeColors[color]).toEqual([...EYE_COLOR_LUTS[color]]);
    }

    // Pixel swap unit check: [skinMid, sclera, undergarment] -> only skinMid changes
    const skinMid = hexToRgb(MASTER_SKIN_RAMP[1]);
    const deepMid = hexToRgb(SKIN_TONE_LUTS.deep[1]);
    const pixels = new Uint8ClampedArray([
      skinMid[0], skinMid[1], skinMid[2], 255,
      255, 255, 255, 255,
      75, 62, 66, 255,
    ]);
    const replaced = swapRgbaPalette(pixels, MASTER_SKIN_RAMP, SKIN_TONE_LUTS.deep);
    expect(replaced).toBe(1);
    expect([...pixels.slice(0, 4)]).toEqual([deepMid[0], deepMid[1], deepMid[2], 255]);
    expect([...pixels.slice(4, 8)]).toEqual([255, 255, 255, 255]);
    expect([...pixels.slice(8, 12)]).toEqual([75, 62, 66, 255]);
  });
});
