import { h } from "preact";
import { useState } from "preact/hooks";

export type CharacterDirection = 0 | 1 | 2 | 3;
export type CharacterPose = 0 | 1 | 2;

export function CharacterBaseWipPreview({
  direction,
  pose = 0,
}: {
  direction: CharacterDirection;
  pose?: CharacterPose;
}) {
  const [unavailable, setUnavailable] = useState(false);

  if (!import.meta.env.DEV) {
    return h("p", { className: "character-base-preview__missing" }, "Base-body reference จะแสดงในเครื่อง dev เท่านั้น");
  }
  if (unavailable) {
    return h("p", { className: "character-base-preview__missing" }, "ไม่พบไฟล์ base-body WIP ใน art/inbox/ ของเครื่องนี้");
  }

  return h(
    "div",
    { className: "character-base-preview" },
    h("img", {
      className: "character-base-preview__sheet",
      src: "/__dev-art/character-base-wip.png",
      alt: `Base body WIP ทิศ ${direction + 1} โพส ${pose + 1}`,
      onError: () => setUnavailable(true),
      style: { transform: `translate(${-pose * 100 / 3}%, ${-direction * 100 / 4}%)` },
    }),
  );
}
