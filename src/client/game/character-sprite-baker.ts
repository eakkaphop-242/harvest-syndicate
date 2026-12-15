import type Phaser from "phaser";
import {
  CharacterAppearance,
  DEFAULT_CHARACTER_APPEARANCE,
  type CharacterAppearance as CharacterAppearanceType,
} from "../../shared/protocol.js";
import {
  BOTTOM_LAYER_URLS,
  CLOTHING_COLOR_LUTS,
  EYE_COLOR_LUTS,
  GLASSES_LAYER_URLS,
  HAIR_COLOR_LUTS,
  HAIR_LAYER_URLS,
  HEADWEAR_LAYER_URLS,
  MASTER_EYE_RAMP,
  MASTER_FABRIC_RAMP,
  MASTER_HAIR_RAMP,
  MASTER_SHOE_RAMP,
  MASTER_SKIN_RAMP,
  PLAYER_BASE_BODY_URL,
  PLAYER_EYES_URL,
  SHOE_COLOR_LUTS,
  SHOE_LAYER_URLS,
  SKIN_TONE_LUTS,
  TOP_LAYER_URLS,
  swapRgbaPalette,
  type HexColor,
} from "../ui/character-palettes.js";

export const SHEET_WIDTH = 384;
export const SHEET_HEIGHT = 256;
export const CELL_SIZE = 64;
export const SHEET_COLS = 6;
export const SHEET_ROWS = 4;

export type FacingDir = "down" | "up" | "left" | "right";

export function facingToRow(facing: FacingDir): 0 | 1 | 2 | 3 {
  switch (facing) {
    case "down":
      return 0;
    case "up":
      return 1;
    case "left":
      return 2;
    case "right":
      return 3;
  }
}

export function appearanceCacheKey(a: CharacterAppearanceType): string {
  return [
    "char",
    a.skinTone,
    a.eyeColor,
    a.hairStyle,
    a.hairColor,
    a.headwear,
    a.glasses,
    a.topStyle,
    a.topColor,
    a.bottomStyle,
    a.bottomColor,
    a.shoeStyle,
    a.shoeColor,
  ].join("-");
}

export function parseAppearanceJson(raw?: string | null): CharacterAppearanceType {
  if (!raw) return DEFAULT_CHARACTER_APPEARANCE;
  try {
    const parsed = CharacterAppearance.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : DEFAULT_CHARACTER_APPEARANCE;
  } catch {
    return DEFAULT_CHARACTER_APPEARANCE;
  }
}

/** Upper crown clip height (px) inside a 64×64 cell when wearing a full-crown hat so hair never pokes above the hat. */
export function getHairClipTopY(
  headwear: CharacterAppearanceType["headwear"],
  col: number,
  row: 0 | 1 | 2 | 3 = 0,
): number {
  if (headwear === "none" || headwear === "flowerCrown") return 0;
  const base = headwear === "bonnet" ? 12 : 11;
  const dy =
    col === 1
      ? 1
      : (col === 3 || col === 5) && row !== 3
        ? -1
        : col === 4 && row === 3
          ? 1
          : 0;
  return base + dy;
}

const imageCache = new Map<string, Promise<HTMLImageElement>>();

function loadImage(url: string): Promise<HTMLImageElement> {
  let pending = imageCache.get(url);
  if (!pending) {
    pending = new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Failed to load character layer: ${url}`));
      img.src = url;
    });
    imageCache.set(url, pending);
  }
  return pending;
}

function drawSwappedSheet(
  targetCtx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  fromRamp: readonly HexColor[],
  toRamp: readonly HexColor[],
  clipPerCell?: (row: 0 | 1 | 2 | 3, col: number) => number,
) {
  const scratch = document.createElement("canvas");
  scratch.width = SHEET_WIDTH;
  scratch.height = SHEET_HEIGHT;
  const sctx = scratch.getContext("2d", { colorSpace: "srgb", willReadFrequently: true });
  if (!sctx) return;
  sctx.imageSmoothingEnabled = false;
  sctx.drawImage(img, 0, 0, SHEET_WIDTH, SHEET_HEIGHT);
  if (clipPerCell) {
    for (let row = 0; row < SHEET_ROWS; row++) {
      for (let col = 0; col < SHEET_COLS; col++) {
        const clipY = clipPerCell(row as 0 | 1 | 2 | 3, col);
        if (clipY > 0) {
          sctx.clearRect(col * CELL_SIZE, row * CELL_SIZE, CELL_SIZE, clipY);
        }
      }
    }
  }
  const sheetData = sctx.getImageData(0, 0, SHEET_WIDTH, SHEET_HEIGHT);
  swapRgbaPalette(sheetData.data, fromRamp, toRamp);
  sctx.putImageData(sheetData, 0, 0);
  targetCtx.drawImage(scratch, 0, 0);
}

/**
 * Bake a complete 384×256 (6 cols × 4 rows) layered character sprite sheet onto an offscreen canvas.
 * Z-order: body → eyes → shoes → bottoms → tops → hair (crown-clipped under hats) → glasses → headwear.
 */
export async function bakeCharacterSheetCanvas(appearance: CharacterAppearanceType): Promise<HTMLCanvasElement> {
  const glassesUrl = appearance.glasses === "none" ? null : GLASSES_LAYER_URLS[appearance.glasses];
  const headwearUrl = appearance.headwear === "none" ? null : HEADWEAR_LAYER_URLS[appearance.headwear];

  const urls = [
    PLAYER_BASE_BODY_URL,
    PLAYER_EYES_URL,
    SHOE_LAYER_URLS[appearance.shoeStyle],
    BOTTOM_LAYER_URLS[appearance.bottomStyle],
    TOP_LAYER_URLS[appearance.topStyle],
    HAIR_LAYER_URLS[appearance.hairStyle],
  ];
  if (glassesUrl) urls.push(glassesUrl);
  if (headwearUrl) urls.push(headwearUrl);

  const [bodyImg, eyesImg, shoeImg, bottomImg, topImg, hairImg, ...accImgs] = await Promise.all(urls.map(loadImage));

  const out = document.createElement("canvas");
  out.width = SHEET_WIDTH;
  out.height = SHEET_HEIGHT;
  const ctx = out.getContext("2d", { colorSpace: "srgb" });
  if (!ctx) return out;
  ctx.imageSmoothingEnabled = false;

  drawSwappedSheet(ctx, bodyImg!, MASTER_SKIN_RAMP, SKIN_TONE_LUTS[appearance.skinTone]);
  drawSwappedSheet(ctx, eyesImg!, MASTER_EYE_RAMP, EYE_COLOR_LUTS[appearance.eyeColor]);
  drawSwappedSheet(ctx, shoeImg!, MASTER_SHOE_RAMP, SHOE_COLOR_LUTS[appearance.shoeColor]);
  drawSwappedSheet(ctx, bottomImg!, MASTER_FABRIC_RAMP, CLOTHING_COLOR_LUTS[appearance.bottomColor]);
  drawSwappedSheet(ctx, topImg!, MASTER_FABRIC_RAMP, CLOTHING_COLOR_LUTS[appearance.topColor]);
  drawSwappedSheet(ctx, hairImg!, MASTER_HAIR_RAMP, HAIR_COLOR_LUTS[appearance.hairColor], (row, col) =>
    getHairClipTopY(appearance.headwear, col, row),
  );

  for (const accImg of accImgs) {
    ctx.drawImage(accImg, 0, 0, SHEET_WIDTH, SHEET_HEIGHT);
  }
  return out;
}

const inflightTextures = new Map<string, Promise<string>>();

/**
 * Ensure a Phaser spritesheet texture + 8 idle/walk animations exist for `appearance`.
 * Returns the Phaser texture key (cached across players sharing identical appearance).
 */
export async function ensureCharacterTexture(
  scene: Phaser.Scene,
  appearance: CharacterAppearanceType,
): Promise<string> {
  const key = appearanceCacheKey(appearance);
  if (scene.textures.exists(key)) return key;

  let pending = inflightTextures.get(key);
  if (!pending) {
    pending = bakeCharacterSheetCanvas(appearance)
      .then((canvas) => {
        if (!scene.textures.exists(key)) {
          const tex = scene.textures.addCanvas(key, canvas);
          if (tex) {
            let idx = 0;
            for (let row = 0; row < SHEET_ROWS; row++) {
              for (let col = 0; col < SHEET_COLS; col++) {
                tex.add(idx, 0, col * CELL_SIZE, row * CELL_SIZE, CELL_SIZE, CELL_SIZE);
                idx++;
              }
            }
          }
        }
        registerCharacterAnimations(scene, key);
        return key;
      })
      .finally(() => {
        inflightTextures.delete(key);
      });
    inflightTextures.set(key, pending);
  }
  return pending;
}

export function animKey(textureKey: string, moving: boolean, facing: FacingDir): string {
  return `${textureKey}:${moving ? "walk" : "idle"}:${facing}`;
}

function registerCharacterAnimations(scene: Phaser.Scene, textureKey: string) {
  const dirs: readonly FacingDir[] = ["down", "up", "left", "right"];
  for (const dir of dirs) {
    const row = facingToRow(dir);
    const base = row * SHEET_COLS;

    const idleKey = animKey(textureKey, false, dir);
    if (!scene.anims.exists(idleKey)) {
      scene.anims.create({
        key: idleKey,
        frames: [
          { key: textureKey, frame: base + 0 },
          { key: textureKey, frame: base + 1 },
        ],
        frameRate: 2.5,
        repeat: -1,
      });
    }

    const walkKey = animKey(textureKey, true, dir);
    if (!scene.anims.exists(walkKey)) {
      scene.anims.create({
        key: walkKey,
        frames: [
          { key: textureKey, frame: base + 2 },
          { key: textureKey, frame: base + 3 },
          { key: textureKey, frame: base + 4 },
          { key: textureKey, frame: base + 5 },
        ],
        frameRate: 8,
        repeat: -1,
      });
    }
  }
}
