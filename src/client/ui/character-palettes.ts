import type {
  BottomStyle,
  ClothingColor,
  EyeColor,
  ShoeColor,
  ShoeStyle,
  SkinTone,
  TopStyle,
} from "../../shared/protocol.js";

export type RgbTuple = readonly [number, number, number];
export type HexColor = `#${string}`;

export const PLAYER_BASE_BODY_URL = "/game/sprites/characters/player-base-body.png";
export const PLAYER_BASE_ARMS_FRONT_URL = "/game/sprites/characters/player-base-arms-front.png";
export const PLAYER_EYES_URL = "/game/sprites/characters/player-eyes.png";

export const getTopLayerUrl = (style: TopStyle) => `/game/sprites/characters/tops/${style}.png`;
export const getBottomLayerUrl = (style: BottomStyle) => `/game/sprites/characters/bottoms/${style}.png`;
export const getShoeLayerUrl = (style: ShoeStyle) => `/game/sprites/characters/shoes/${style}.png`;

/** Tops whose side-view torso is solid underneath and requires arms-front rendered above them (#243/#247). */
export function topNeedsArmsFrontOverlay(style: TopStyle): boolean {
  return style === "blouse" || style === "tunic" || style === "vest" || style === "sweater";
}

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

/** Master 4-shade neutral fabric ramp shared by all 6 tops (#247) and 3 bottoms (#248). */
export const MASTER_FABRIC_RAMP: readonly [HexColor, HexColor, HexColor, HexColor] = [
  "#D8D2C2",
  "#BDB6A4",
  "#968F7E",
  "#5D5549",
];

/** Nine clothing-color LUTs sampled from #247 img2.png. */
export const CLOTHING_COLOR_LUTS: Record<ClothingColor, readonly [HexColor, HexColor, HexColor, HexColor]> = {
  cream: ["#FFFCE6", "#EFE5C8", "#CFC09E", "#8A7656"],
  brown: ["#A67449", "#8E5E36", "#6D4322", "#472710"],
  red: ["#E2543E", "#C93C2C", "#9E2418", "#68140D"],
  orange: ["#F28A2E", "#DC701B", "#B3520C", "#783004"],
  yellow: ["#F7CE24", "#E2B20B", "#B08205", "#7A5403"],
  green: ["#629C46", "#4B8235", "#315D22", "#1E3B11"],
  blue: ["#608BC2", "#4973AC", "#2D4E7B", "#1E3050"],
  purple: ["#984CB2", "#7E359B", "#5B2172", "#3D124E"],
  rose: ["#E6768E", "#D25B75", "#A4364E", "#7A1E34"],
};

/** Master 4-shade shoe ramp shared by all 4 footwear styles (#248). */
export const MASTER_SHOE_RAMP: readonly [HexColor, HexColor, HexColor, HexColor] = [
  "#9E6E46",
  "#7D5130",
  "#5A371E",
  "#3A2112",
];

/** Six shoe-color LUTs (#248). */
export const SHOE_COLOR_LUTS: Record<ShoeColor, readonly [HexColor, HexColor, HexColor, HexColor]> = {
  brown: ["#9E6E46", "#7D5130", "#5A371E", "#3A2112"],
  black: ["#5A575E", "#413E46", "#2B2930", "#19171D"],
  cream: ["#F3EAD2", "#DDD0B0", "#B5A584", "#78694E"],
  red: ["#C85545", "#A53B2F", "#7D241C", "#4E1410"],
  green: ["#5D8648", "#466B34", "#2E4C21", "#1B3013"],
  blue: ["#587FA4", "#416588", "#2B4663", "#1A2C40"],
};

export function hexToRgb(hex: HexColor): RgbTuple {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
}

/**
 * Exact indexed RGBA palette swap in place.
 * Pixels whose RGB does not match any entry in `fromRamp` (such as sclera, lash, belts, buttons, or white sneaker soles) remain untouched.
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
