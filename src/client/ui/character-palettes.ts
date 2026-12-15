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

type Ramp4 = readonly [HexColor, HexColor, HexColor, HexColor];

const CLOTHING_BASE = "/game/sprites/characters";

/** 24-frame (6×4) master garment layers (#247 tops, #248 bottoms & shoes). */
export const TOP_LAYER_URLS: Record<TopStyle, string> = {
  workShirt: `${CLOTHING_BASE}/tops/workShirt.png`,
  blouse: `${CLOTHING_BASE}/tops/blouse.png`,
  tunic: `${CLOTHING_BASE}/tops/tunic.png`,
  overalls: `${CLOTHING_BASE}/tops/overalls.png`,
  vest: `${CLOTHING_BASE}/tops/vest.png`,
  sweater: `${CLOTHING_BASE}/tops/sweater.png`,
};

export const BOTTOM_LAYER_URLS: Record<BottomStyle, string> = {
  trousers: `${CLOTHING_BASE}/bottoms/trousers.png`,
  shorts: `${CLOTHING_BASE}/bottoms/shorts.png`,
  skirt: `${CLOTHING_BASE}/bottoms/skirt.png`,
};

export const SHOE_LAYER_URLS: Record<ShoeStyle, string> = {
  boots: `${CLOTHING_BASE}/shoes/boots.png`,
  shoes: `${CLOTHING_BASE}/shoes/shoes.png`,
  sandals: `${CLOTHING_BASE}/shoes/sandals.png`,
  sneakers: `${CLOTHING_BASE}/shoes/sneakers.png`,
};

/** Neutral 4-shade fabric ramp baked into every top/bottom layer (#247). */
export const MASTER_FABRIC_RAMP: Ramp4 = ["#D8D2C2", "#BDB6A4", "#968F7E", "#5D5549"];

/** Nine clothing color LUTs sampled from #247 img2.png. */
export const CLOTHING_COLOR_LUTS: Record<ClothingColor, Ramp4> = {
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

/** 4-shade leather ramp baked into every shoe layer (#248). */
export const MASTER_SHOE_RAMP: Ramp4 = ["#9E6E46", "#7D5130", "#5A371E", "#3A2112"];

/** Six shoe color LUTs (#248). */
export const SHOE_COLOR_LUTS: Record<ShoeColor, Ramp4> = {
  brown: ["#9E6E46", "#7D5130", "#5A371E", "#3A2112"],
  black: ["#5A575E", "#413E46", "#2B2930", "#19171D"],
  cream: ["#F3EAD2", "#DDD0B0", "#B5A584", "#78694E"],
  red: ["#C85545", "#A53B2F", "#7D241C", "#4E1410"],
  green: ["#5D8648", "#466B34", "#2E4C21", "#1B3013"],
  blue: ["#587FA4", "#416588", "#2B4663", "#1A2C40"],
};

/** Fixed accent colors (ivory inner tee, brass buttons, belt leather) that never palette-swap. */
export const GARMENT_ACCENT_COLORS: readonly HexColor[] = [
  "#F4EEE2",
  "#DED5C4",
  "#B8AE9B",
  "#60564C",
  "#D8A844",
  "#7D5233",
  "#433226",
];

export function hexToRgb(hex: HexColor): RgbTuple {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
}

/**
 * Indexed RGBA palette swap in place with ±2 per-channel tolerance so browser
 * canvas color-space rounding (e.g. macOS Display P3 ↔ sRGB ±1–2 drift) never
 * leaves unswapped speckles, while disjoint accents/sclera/undergarments stay untouched.
 */
export function swapRgbaPalette(
  rgba: Uint8ClampedArray | Uint8Array,
  fromRamp: readonly HexColor[],
  toRamp: readonly HexColor[],
  tolerance = 2,
): number {
  const src = fromRamp.map(hexToRgb);
  const dst = toRamp.map(hexToRgb);
  let replaced = 0;

  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] === 0) continue;
    const r = rgba[i]!;
    const g = rgba[i + 1]!;
    const b = rgba[i + 2]!;
    let bestIdx = -1;
    let bestDist = Infinity;
    for (let k = 0; k < src.length; k++) {
      const s = src[k]!;
      const dr = Math.abs(r - s[0]);
      const dg = Math.abs(g - s[1]);
      const db = Math.abs(b - s[2]);
      if (dr <= tolerance && dg <= tolerance && db <= tolerance) {
        const dist = dr + dg + db;
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = k;
        }
      }
    }
    if (bestIdx !== -1) {
      const d = dst[bestIdx]!;
      rgba[i] = d[0];
      rgba[i + 1] = d[1];
      rgba[i + 2] = d[2];
      replaced++;
    }
  }
  return replaced;
}
