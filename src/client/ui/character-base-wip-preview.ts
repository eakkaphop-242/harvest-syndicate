import { h } from "preact";
import { useState } from "preact/hooks";
import type { CharacterAppearance } from "../../shared/protocol.js";

export type CharacterDirection = 0 | 1 | 2 | 3;
export type CharacterPose = 0 | 1 | 2;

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

export function CharacterBaseWipPreview({
  direction,
  pose = 0,
  appearance,
}: {
  direction: CharacterDirection;
  pose?: CharacterPose;
  appearance?: CharacterAppearance;
}) {
  const [unavailable, setUnavailable] = useState(false);

  if (!import.meta.env.DEV) {
    return h("p", { className: "character-base-preview__missing" }, "Base-body reference จะแสดงในเครื่อง dev เท่านั้น");
  }
  if (unavailable) {
    return h("p", { className: "character-base-preview__missing" }, "ไม่พบไฟล์ base-body WIP ใน art/inbox/ ของเครื่องนี้");
  }

  const transform = `translate(${(-pose * 100) / 3}%, ${(-direction * 100) / 4}%)`;
  const overlayLayers = getActiveStarterLayers(appearance);

  return h(
    "div",
    { className: "character-base-preview" },
    h("img", {
      className: "character-base-preview__sheet",
      src: "/__dev-art/character-base-wip.png",
      alt: `Base body WIP ทิศ ${direction + 1} โพส ${pose + 1}`,
      onError: () => setUnavailable(true),
      style: { transform },
    }),
    ...overlayLayers.map((src) =>
      h("img", {
        key: src,
        className: "character-base-preview__sheet",
        src,
        alt: "",
        "aria-hidden": true,
        style: { transform },
      }),
    ),
  );
}
