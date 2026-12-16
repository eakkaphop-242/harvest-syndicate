import { describe, expect, it } from "vitest";
import { fishShopSellPrice } from "./fishing.js";
import {
  buildLandLevelsView,
  cropEatStamina,
  LAND_MAX_LEVEL,
  nextLandPrice,
  nextToolTier,
  parseToolItem,
  TOOL_UPGRADE_PRICE,
  toolAoELabelTh,
  toolAoEOffsetsForTier,
} from "./upgrades.js";

describe("shared upgrades (tools & B6 land expansion)", () => {
  it("parses valid tool item IDs and rejects invalid ones", () => {
    expect(parseToolItem("tool.hoe.wood")).toEqual({ kind: "hoe", tier: "wood" });
    expect(parseToolItem("tool.wateringCan.iridium")).toEqual({ kind: "wateringCan", tier: "iridium" });
    expect(parseToolItem("tool.hoe.diamond")).toBeNull();
    expect(parseToolItem("crop.spring.fast")).toBeNull();
  });

  it("advances tool tiers from wood up to iridium and stops at max", () => {
    expect(nextToolTier("wood")).toBe("copper");
    expect(nextToolTier("copper")).toBe("iron");
    expect(nextToolTier("iron")).toBe("gold");
    expect(nextToolTier("gold")).toBe("iridium");
    expect(nextToolTier("iridium")).toBeNull();
    expect(TOOL_UPGRADE_PRICE.copper).toBe(500);
    expect(toolAoELabelTh("hoe", "gold")).toBe("3×3 ช่อง");
  });

  it("builds 6 B6 land levels matching BALANCE.land.levels", () => {
    const view = buildLandLevelsView(2);
    expect(view).toHaveLength(LAND_MAX_LEVEL);
    expect(view[0]?.unlocked).toBe(true);
    expect(view[1]?.unlocked).toBe(true);
    expect(view[2]?.unlocked).toBe(false);
    expect(nextLandPrice(1)).toBe(3000);
    expect(nextLandPrice(2)).toBe(7000);
    expect(nextLandPrice(6)).toBeNull();
  });

  it("computes multi-tile tool AoE offsets, crop eat stamina, and fish direct shop prices", () => {
    expect(toolAoEOffsetsForTier("wood", "down")).toHaveLength(1);
    expect(toolAoEOffsetsForTier("copper", "down")).toHaveLength(3);
    expect(toolAoEOffsetsForTier("iron", "right")).toHaveLength(5);
    expect(toolAoEOffsetsForTier("gold", "up")).toHaveLength(9);
    expect(toolAoEOffsetsForTier("iridium", "left")).toHaveLength(18);
    expect(cropEatStamina("crop.spring.fast", 1)).toBe(12);
    expect(cropEatStamina("crop.spring.fast", 5)).toBe(24);
    expect(cropEatStamina("seed.spring.fast", 1)).toBeNull();
    expect(fishShopSellPrice("fish.silver-barb")).toBe(35);
    expect(fishShopSellPrice("fish.grouper")).toBe(180);
  });
});
