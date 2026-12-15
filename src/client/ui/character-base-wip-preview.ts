import { h } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { DEFAULT_CHARACTER_APPEARANCE, type CharacterAppearance } from "../../shared/protocol.js";
import {
  CLOTHING_COLOR_LUTS,
  EYE_COLOR_LUTS,
  MASTER_EYE_RAMP,
  MASTER_FABRIC_RAMP,
  MASTER_SHOE_RAMP,
  MASTER_SKIN_RAMP,
  PLAYER_BASE_ARMS_FRONT_URL,
  PLAYER_BASE_BODY_URL,
  PLAYER_EYES_URL,
  SHOE_COLOR_LUTS,
  SKIN_TONE_LUTS,
  getBottomLayerUrl,
  getShoeLayerUrl,
  getTopLayerUrl,
  swapRgbaPalette,
  topNeedsArmsFrontOverlay,
  type HexColor,
} from "./character-palettes.js";

export type CharacterDirection = 0 | 1 | 2 | 3;
/** 0=idleA, 1=idleB, 2=walk1, 3=walk2, 4=walk3, 5=walk4 (#243 6-column sheet) */
export type CharacterFrame = 0 | 1 | 2 | 3 | 4 | 5;

const CELL_SIZE = 64;

const STARTER_LAYERS = {
  boots: "/game/sprites/characters/starter-farmer-boots.png",
  trousers: "/game/sprites/characters/starter-farmer-trousers.png",
  shirt: "/game/sprites/characters/starter-farmer-shirt.png",
  overallBib: "/game/sprites/characters/starter-farmer-overall-bib.png",
} as const;

export function getActiveStarterLayers(appearance?: CharacterAppearance): string[] {
  if (!appearance) return [];
  const layers: string[] = [];
  if (appearance.shoeStyle === "boots") layers.push(STARTER_LAYERS.boots);
  if (appearance.bottomStyle === "trousers") layers.push(STARTER_LAYERS.trousers);
  if (appearance.topStyle === "workShirt" || appearance.topStyle === "overalls") {
    layers.push(STARTER_LAYERS.shirt);
  }
  if (appearance.topStyle === "overalls") layers.push(STARTER_LAYERS.overallBib);
  return layers;
}

const imageCache = new Map<string, Promise<HTMLImageElement>>();

function loadSprite(url: string): Promise<HTMLImageElement> {
  let pending = imageCache.get(url);
  if (!pending) {
    pending = new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Failed to load sprite: ${url}`));
      img.src = url;
    });
    imageCache.set(url, pending);
  }
  return pending;
}

function drawPaletteSwappedFrame(
  targetCtx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  sx: number,
  sy: number,
  fromRamp: readonly HexColor[],
  toRamp: readonly HexColor[],
) {
  const scratch = document.createElement("canvas");
  scratch.width = CELL_SIZE;
  scratch.height = CELL_SIZE;
  const sctx = scratch.getContext("2d");
  if (!sctx) return;
  sctx.imageSmoothingEnabled = false;
  sctx.drawImage(img, sx, sy, CELL_SIZE, CELL_SIZE, 0, 0, CELL_SIZE, CELL_SIZE);
  const frameData = sctx.getImageData(0, 0, CELL_SIZE, CELL_SIZE);
  swapRgbaPalette(frameData.data, fromRamp, toRamp);
  sctx.putImageData(frameData, 0, 0);
  targetCtx.drawImage(scratch, 0, 0);
}

export function CharacterBaseWipPreview({
  direction,
  frame = 0,
  appearance = DEFAULT_CHARACTER_APPEARANCE,
}: {
  direction: CharacterDirection;
  frame?: CharacterFrame;
  appearance?: CharacterAppearance;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [failed, setFailed] = useState(false);

  const { skinTone, eyeColor, topStyle, topColor, bottomStyle, bottomColor, shoeStyle, shoeColor } = appearance;

  useEffect(() => {
    let cancelled = false;
    const urls = [
      PLAYER_BASE_BODY_URL,
      PLAYER_EYES_URL,
      getShoeLayerUrl(shoeStyle),
      getBottomLayerUrl(bottomStyle),
      getTopLayerUrl(topStyle),
      PLAYER_BASE_ARMS_FRONT_URL,
    ];

    Promise.all(urls.map(loadSprite))
      .then(([bodyImg, eyesImg, shoeImg, bottomImg, topImg, armsFrontImg]) => {
        if (cancelled) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, CELL_SIZE, CELL_SIZE);

        const sx = frame * CELL_SIZE;
        const sy = direction * CELL_SIZE;

        // Canonical Z-order (#243/#244/#247/#248): body → eyes → shoes → bottoms → tops → arms-front
        drawPaletteSwappedFrame(ctx, bodyImg!, sx, sy, MASTER_SKIN_RAMP, SKIN_TONE_LUTS[skinTone]);
        drawPaletteSwappedFrame(ctx, eyesImg!, sx, sy, MASTER_EYE_RAMP, EYE_COLOR_LUTS[eyeColor]);
        drawPaletteSwappedFrame(ctx, shoeImg!, sx, sy, MASTER_SHOE_RAMP, SHOE_COLOR_LUTS[shoeColor]);
        drawPaletteSwappedFrame(ctx, bottomImg!, sx, sy, MASTER_FABRIC_RAMP, CLOTHING_COLOR_LUTS[bottomColor]);
        drawPaletteSwappedFrame(ctx, topImg!, sx, sy, MASTER_FABRIC_RAMP, CLOTHING_COLOR_LUTS[topColor]);
        if (topNeedsArmsFrontOverlay(topStyle)) {
          drawPaletteSwappedFrame(ctx, armsFrontImg!, sx, sy, MASTER_SKIN_RAMP, SKIN_TONE_LUTS[skinTone]);
        }

        setFailed(false);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [direction, frame, skinTone, eyeColor, topStyle, topColor, bottomStyle, bottomColor, shoeStyle, shoeColor]);

  if (failed) {
    return h("p", { className: "character-base-preview__missing" }, "ไม่สามารถโหลดภาพตัวละครได้");
  }

  return h(
    "div",
    { className: "character-base-preview" },
    h("canvas", {
      ref: canvasRef,
      width: CELL_SIZE,
      height: CELL_SIZE,
      className: "character-base-preview__canvas",
      role: "img",
      "aria-label": `พรีวิวตัวละคร ทิศ ${direction + 1} เฟรม ${frame + 1}`,
    }),
  );
}
