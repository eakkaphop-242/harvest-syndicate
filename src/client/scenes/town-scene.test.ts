import { describe, expect, it } from "vitest";
import {
  isNearClosedShopSign,
  isShopClosedSignVisible,
  rowboatFrameForFacing,
  SHOP_CLOSED_SIGN_DEF,
  tileLayerMatrix,
} from "./town-scene-data.js";

describe("TownScene closed shop sign (#142)", () => {
  it("shows the sign only during the night phase and detects nearby interaction", () => {
    expect(isShopClosedSignVisible("day")).toBe(false);
    expect(isShopClosedSignVisible("evening")).toBe(false);
    expect(isShopClosedSignVisible("night")).toBe(true);

    expect(isNearClosedShopSign("town-plaza", SHOP_CLOSED_SIGN_DEF.x + 12, SHOP_CLOSED_SIGN_DEF.y, "night")).toBe(true);
    expect(isNearClosedShopSign("town-plaza", SHOP_CLOSED_SIGN_DEF.x + 12, SHOP_CLOSED_SIGN_DEF.y, "day")).toBe(false);
    expect(isNearClosedShopSign("farm-lane-1", SHOP_CLOSED_SIGN_DEF.x, SHOP_CLOSED_SIGN_DEF.y, "night")).toBe(false);
    expect(isNearClosedShopSign("town-plaza", SHOP_CLOSED_SIGN_DEF.x + 200, SHOP_CLOSED_SIGN_DEF.y, "night")).toBe(false);
  });
});

describe("TownScene rowboat frames", () => {
  it("maps all eight server facings to their matching spritesheet frame", () => {
    expect(["up", "up-right", "right", "down-right", "down", "down-left", "left", "up-left"]
      .map(rowboatFrameForFacing)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it("uses the default down-facing frame for unknown directions", () => {
    expect(rowboatFrameForFacing("invalid")).toBe(4);
  });
});

describe("TownScene tile layer conversion", () => {
  it("preserves tile gids and converts empty cells for Phaser", () => {
    expect(tileLayerMatrix([0, 1, 2, 0x80000003], 2, 2)).toEqual([
      [-1, 1],
      [2, 3],
    ]);
  });

  it("rejects malformed layer data instead of rendering a partial map", () => {
    expect(() => tileLayerMatrix([1, 2, 3], 2, 2)).toThrow("Tile layer data does not match its dimensions");
  });
});
