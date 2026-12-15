import type {
  BottomStyle,
  Glasses,
  HairStyle,
  Headwear,
  ShoeStyle,
  TopStyle,
} from "../../shared/protocol.js";

export const CREATOR_THUMBNAIL_ATLAS_URL = "/game/sprites/characters/creator-option-thumbnails.png";
export const CREATOR_THUMBNAIL_CELL_WIDTH = 32;
export const CREATOR_THUMBNAIL_CELL_HEIGHT = 48;
/** Vertical crop window (38px tall starting at y=7) keeps all 27 thumbnails 1× pixel-perfect with ≥1px padding. */
export const CREATOR_THUMBNAIL_VIEW_Y_OFFSET = 7;

export type ThumbnailSlot =
  | "hairStyle"
  | "headwear"
  | "glasses"
  | "topStyle"
  | "bottomStyle"
  | "shoeStyle";

export type ThumbnailCoord = { readonly row: number; readonly col: number };

export const CREATOR_THUMBNAILS: {
  hairStyle: Record<HairStyle, ThumbnailCoord>;
  headwear: Record<Exclude<Headwear, "none">, ThumbnailCoord>;
  glasses: Record<Exclude<Glasses, "none">, ThumbnailCoord>;
  topStyle: Record<TopStyle, ThumbnailCoord>;
  bottomStyle: Record<BottomStyle, ThumbnailCoord>;
  shoeStyle: Record<ShoeStyle, ThumbnailCoord>;
} = {
  hairStyle: {
    short: { row: 0, col: 0 },
    sidePart: { row: 9, col: 1 },
    spiky: { row: 9, col: 2 },
    bob: { row: 0, col: 1 },
    long: { row: 0, col: 2 },
    curly: { row: 1, col: 0 },
    ponytail: { row: 1, col: 1 },
    braid: { row: 1, col: 2 },
  },
  headwear: {
    strawHat: { row: 2, col: 0 },
    beret: { row: 2, col: 1 },
    bonnet: { row: 2, col: 2 },
    beanie: { row: 3, col: 0 },
    flowerCrown: { row: 3, col: 1 },
  },
  glasses: {
    round: { row: 4, col: 0 },
    square: { row: 4, col: 1 },
    thin: { row: 4, col: 2 },
  },
  topStyle: {
    workShirt: { row: 5, col: 0 },
    blouse: { row: 5, col: 1 },
    tunic: { row: 5, col: 2 },
    overalls: { row: 6, col: 0 },
    vest: { row: 6, col: 1 },
    sweater: { row: 6, col: 2 },
  },
  bottomStyle: {
    trousers: { row: 7, col: 0 },
    shorts: { row: 7, col: 1 },
    skirt: { row: 7, col: 2 },
  },
  shoeStyle: {
    boots: { row: 8, col: 0 },
    shoes: { row: 8, col: 1 },
    sandals: { row: 8, col: 2 },
    sneakers: { row: 9, col: 0 },
  },
};

export function getThumbnailCoord(slot: ThumbnailSlot, value: string): ThumbnailCoord | null {
  const table = CREATOR_THUMBNAILS[slot] as Record<string, ThumbnailCoord | undefined>;
  return table[value] ?? null;
}

export function getThumbnailBackgroundPosition(coord: ThumbnailCoord): string {
  const x = -(coord.col * CREATOR_THUMBNAIL_CELL_WIDTH);
  const y = -(coord.row * CREATOR_THUMBNAIL_CELL_HEIGHT + CREATOR_THUMBNAIL_VIEW_Y_OFFSET);
  return `${x}px ${y}px`;
}
