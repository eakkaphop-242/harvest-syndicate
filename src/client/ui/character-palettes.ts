import type { EyeColor, SkinTone } from "../../shared/protocol.js";

export type RgbTuple = readonly [number, number, number];
export type HexColor = `#${string}`;

export const PLAYER_BASE_BODY_URL = "/game/sprites/characters/player-base-body.png";
export const PLAYER_BASE_ARMS_FRONT_URL = "/game/sprites/characters/player-base-arms-front.png";
export const PLAYER_EYES_URL = "/game/sprites/characters/player-eyes.png";

/** Master 4-shade warm skin ramp baked into player-base-body.png & player-base-arms-front.png (#243). */
export const MASTER_SKIN_RAMP: readonly [HexColor, HexColor, HexColor, HexColor] = [
  "#FBC89F",
  "#F3B282",
  "#D98E67",
  "#6B2B33",
];

/** Six skin-tone palette LUTs matched to #244 skin_ref.png. */
export const SKIN_TONE_LUTS: Record<SkinTone, readonly [HexColor, HexColor, HexColor, HexColor]> = {
  porcelain: ["#FFF0DC", "#FBEAD1", "#E2BBAA", "#9C5760"],
  fair: ["#FCE0C8", "#F7C9AA", "#DF9D80", "#9E4C52"],
  warm: ["#FBC89F", "#F3B282", "#D98E67", "#6B2B33"],
  tan: ["#EBB47A", "#DC9C5E", "#BC7647", "#73372D"],
  brown: ["#D08658", "#B26842", "#8E4A32", "#592226"],
  deep: ["#9E5740", "#7B412F", "#5D2D23", "#361A19"],
};

/** Master 2-shade iris ramp baked into player-eyes.png (#244). */
export const MASTER_EYE_RAMP: readonly [HexColor, HexColor] = ["#8B4B32", "#4E2911"];

/** Six eye-color palette LUTs matched to #244 eye_ref.png. */
export const EYE_COLOR_LUTS: Record<EyeColor, readonly [HexColor, HexColor]> = {
  brown: ["#8B4B32", "#4E2911"],
  hazel: ["#9E8734", "#5F491A"],
  green: ["#3E9A46", "#1D5220"],
  blue: ["#3E80DC", "#1F4484"],
  gray: ["#8E95A0", "#555A66"],
  violet: ["#9154B8", "#4B225E"],
};

export function hexToRgb(hex: HexColor): RgbTuple {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
}

/**
 * Exact indexed RGBA palette swap in place.
 * Pixels whose RGB does not match any entry in `fromRamp` (such as sclera, lash, or undergarments) remain untouched.
 */
export function swapRgbaPalette(
  rgba: Uint8ClampedArray | Uint8Array,
  fromRamp: readonly HexColor[],
  toRamp: readonly HexColor[],
): number {
  const src = fromRamp.map(hexToRgb);
  const dst = toRamp.map(hexToRgb);
  let replaced = 0;

  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] === 0) continue;
    const r = rgba[i]!;
    const g = rgba[i + 1]!;
    const b = rgba[i + 2]!;
    for (let k = 0; k < src.length; k++) {
      const s = src[k]!;
      if (r === s[0] && g === s[1] && b === s[2]) {
        const d = dst[k]!;
        rgba[i] = d[0];
        rgba[i + 1] = d[1];
        rgba[i + 2] = d[2];
        replaced++;
        break;
      }
    }
  }
  return replaced;
}
