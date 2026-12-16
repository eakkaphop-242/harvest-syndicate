import { h } from "preact";
import { describeItem } from "../game/game-hud-model.js";

export interface ItemIconProps {
  itemId: string;
  rotten?: boolean;
  size?: number;
  className?: string;
}

/**
 * Reusable pixel-art sprite icon renderer for tools, crops, seeds, fish, compost, and rotten items.
 */
export function ItemIcon({ itemId, rotten = false, size = 32, className = "" }: ItemIconProps) {
  const info = describeItem(itemId);
  const cls = `hs-item-icon${className ? ` ${className}` : ""}`;

  if (rotten) {
    return h("img", {
      class: cls,
      src: "/game/sprites/items/rotten-crop.png",
      alt: info.label,
      width: size,
      height: size,
      style: { width: `${size}px`, height: `${size}px` },
    });
  }

  if (info.toolSprite) {
    // tools.png is a 5x5 sheet (col 0..4, row 0..4)
    const sheetSize = size * 5;
    return h("span", {
      class: `${cls} is-sprite`,
      role: "img",
      "aria-label": info.label,
      style: {
        width: `${size}px`,
        height: `${size}px`,
        backgroundImage: 'url("/game/sprites/items/tools.png")',
        backgroundSize: `${sheetSize}px ${sheetSize}px`,
        backgroundPosition: `-${info.toolSprite.col * size}px -${info.toolSprite.row * size}px`,
      },
    });
  }

  if (info.cropSlug && (info.kind === "crop" || info.kind === "seed")) {
    // <slug>-icons.png is a 2-frame horizontal sheet: frame 0 = crop, frame 1 = seed
    const offset = info.kind === "seed" ? -size : 0;
    return h("span", {
      class: `${cls} is-sprite`,
      role: "img",
      "aria-label": info.label,
      style: {
        width: `${size}px`,
        height: `${size}px`,
        backgroundImage: `url("/game/sprites/crops/${info.cropSlug}-icons.png")`,
        backgroundSize: `${size * 2}px ${size}px`,
        backgroundPosition: `${offset}px 0px`,
      },
    });
  }

  if (info.spriteUrl) {
    return h("img", {
      class: cls,
      src: info.spriteUrl,
      alt: info.label,
      width: size,
      height: size,
      style: { width: `${size}px`, height: `${size}px` },
    });
  }

  return h(
    "span",
    {
      class: `${cls} is-emoji`,
      "aria-hidden": true,
      style: { width: `${size}px`, height: `${size}px`, fontSize: `${Math.round(size * 0.65)}px` },
    },
    info.icon,
  );
}
