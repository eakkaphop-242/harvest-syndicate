import { h } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { DEFAULT_CHARACTER_APPEARANCE, type CharacterAppearance } from "../../shared/protocol.js";
import {
  EYE_COLOR_LUTS,
  MASTER_EYE_RAMP,
  MASTER_SKIN_RAMP,
  PLAYER_BASE_BODY_URL,
  PLAYER_EYES_URL,
  SKIN_TONE_LUTS,
  swapRgbaPalette,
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

/** Map 4×6 frame column (0..5) onto #241's 4×3 sheet column (0..2) plus matching 1px vertical bounce. */
function mapStarterOutfitFrame(frame: CharacterFrame): { col: 0 | 1 | 2; dy: number } {
  switch (frame) {
    case 0:
      return { col: 0, dy: 0 };
    case 1:
      return { col: 0, dy: 1 }; // gentle 1px breathing sync with idleB
    case 2:
      return { col: 1, dy: 0 }; // walk1 (left stride)
    case 3:
      return { col: 0, dy: -1 }; // walk2 (passing bounce)
    case 4:
      return { col: 2, dy: 0 }; // walk3 (right stride)
    case 5:
      return { col: 0, dy: -1 }; // walk4 (passing bounce)
  }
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
  fromRamp: readonly `#${string}`[],
  toRamp: readonly `#${string}`[],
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

  const skinTone = appearance.skinTone;
  const eyeColor = appearance.eyeColor;
  const topStyle = appearance.topStyle;
  const bottomStyle = appearance.bottomStyle;
  const shoeStyle = appearance.shoeStyle;

  useEffect(() => {
    let cancelled = false;
    const activeStarter = getActiveStarterLayers(appearance);
    const urls = [PLAYER_BASE_BODY_URL, PLAYER_EYES_URL, ...activeStarter];

    Promise.all(urls.map(loadSprite))
      .then(([bodyImg, eyesImg, ...starterImgs]) => {
        if (cancelled) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, CELL_SIZE, CELL_SIZE);

        const sx = frame * CELL_SIZE;
        const sy = direction * CELL_SIZE;

        // 1) Base body (#243) palette-swapped to selected skinTone (#244)
        drawPaletteSwappedFrame(ctx, bodyImg!, sx, sy, MASTER_SKIN_RAMP, SKIN_TONE_LUTS[skinTone]);

        // 2) Master iris layer (#244) palette-swapped to selected eyeColor (blank on back row)
        drawPaletteSwappedFrame(ctx, eyesImg!, sx, sy, MASTER_EYE_RAMP, EYE_COLOR_LUTS[eyeColor]);

        // 3) Starter farmer outfit layers (#241) aligned to current direction & pose
        const outfitPose = mapStarterOutfitFrame(frame);
        for (const layerImg of starterImgs) {
          ctx.drawImage(
            layerImg,
            outfitPose.col * CELL_SIZE,
            direction * CELL_SIZE,
            CELL_SIZE,
            CELL_SIZE,
            0,
            outfitPose.dy,
            CELL_SIZE,
            CELL_SIZE,
          );
        }
        setFailed(false);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [direction, frame, skinTone, eyeColor, topStyle, bottomStyle, shoeStyle]);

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
