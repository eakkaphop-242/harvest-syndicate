import { describe, expect, it } from "vitest";
import { BALANCE } from "./balance-config.js";
import { cropItemId, type CropSlot, type Season } from "./items.js";
import { CROPS } from "./crops.js";

const SEASONS: readonly Season[] = ["spring", "summer", "autumn", "winter"];
const SLOTS = Object.keys(BALANCE.crops.slots) as CropSlot[];

describe("approved crop roster (#54)", () => {
  it("has 16 unique crops and four distinct slots in every season", () => {
    expect(CROPS).toHaveLength(16);
    expect(new Set(CROPS.map((crop) => crop.id)).size).toBe(CROPS.length);

    for (const season of SEASONS) {
      const seasonal = CROPS.filter((crop) => crop.season === season);
      expect(seasonal).toHaveLength(4);
      expect(new Set(seasonal.map((crop) => crop.slot)).size).toBe(4);
      expect(seasonal.map((crop) => crop.slot).sort()).toEqual([...SLOTS].sort());
    }
  });

  it("uses the existing seasonal slot item IDs and non-empty localized names", () => {
    for (const crop of CROPS) {
      expect(crop.id).toBe(cropItemId(crop.season, crop.slot));
      expect(crop.nameTh.trim()).not.toBe("");
      expect(crop.nameEn.trim()).not.toBe("");
    }
    expect(new Set(CROPS.map((crop) => crop.nameEn)).size).toBe(CROPS.length);
    expect(new Set(CROPS.map((crop) => crop.nameTh)).size).toBe(CROPS.length);
  });

  it("marks the six 32×64 crop art canvases as tall", () => {
    expect(CROPS.filter((crop) => crop.tall).map((crop) => crop.id)).toEqual([
      "crop.summer.medium",
      "crop.summer.long",
      "crop.autumn.medium",
      "crop.autumn.regrow",
      "crop.winter.regrow",
      "crop.winter.long",
    ]);
  });
});
