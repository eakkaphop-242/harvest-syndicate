import { describe, expect, it } from "vitest";
import { DEFAULT_CHARACTER_APPEARANCE } from "../../shared/protocol.js";
import {
  animKey,
  appearanceCacheKey,
  facingToRow,
  getHairClipTopY,
  parseAppearanceJson,
} from "./character-sprite-baker.js";

describe("character sprite baker helpers", () => {
  it("produces stable, distinct cache keys for different appearances", () => {
    const base = appearanceCacheKey(DEFAULT_CHARACTER_APPEARANCE);
    const same = appearanceCacheKey({ ...DEFAULT_CHARACTER_APPEARANCE });
    const diffHair = appearanceCacheKey({ ...DEFAULT_CHARACTER_APPEARANCE, hairStyle: "spiky" });
    const diffHat = appearanceCacheKey({ ...DEFAULT_CHARACTER_APPEARANCE, headwear: "strawHat" });

    expect(base).toBe(same);
    expect(diffHair).not.toBe(base);
    expect(diffHat).not.toBe(base);
  });

  it("parses valid appearance JSON and falls back cleanly on empty or invalid payloads", () => {
    const custom = { ...DEFAULT_CHARACTER_APPEARANCE, hairStyle: "sidePart" as const, headwear: "beret" as const };
    expect(parseAppearanceJson(JSON.stringify(custom))).toEqual(custom);
    expect(parseAppearanceJson("")).toEqual(DEFAULT_CHARACTER_APPEARANCE);
    expect(parseAppearanceJson("not-json")).toEqual(DEFAULT_CHARACTER_APPEARANCE);
    expect(parseAppearanceJson(JSON.stringify({ hairStyle: "invalid" }))).toEqual(DEFAULT_CHARACTER_APPEARANCE);
  });

  it("clips upper hair crown only under full-crown hats and maps facing/anim keys cleanly", () => {
    expect(getHairClipTopY("none", 0)).toBe(0);
    expect(getHairClipTopY("flowerCrown", 0)).toBe(0);
    expect(getHairClipTopY("strawHat", 0)).toBe(11);
    expect(getHairClipTopY("strawHat", 1)).toBe(12);
    expect(getHairClipTopY("bonnet", 0)).toBe(12);
    expect(getHairClipTopY("bonnet", 1)).toBe(13);

    expect(facingToRow("down")).toBe(0);
    expect(facingToRow("up")).toBe(1);
    expect(facingToRow("left")).toBe(2);
    expect(facingToRow("right")).toBe(3);

    expect(animKey("char-a", false, "down")).toBe("char-a:idle:down");
    expect(animKey("char-a", true, "right")).toBe("char-a:walk:right");
  });
});
