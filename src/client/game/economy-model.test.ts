import { describe, expect, it } from "vitest";
import { computeAtmosphere, describeItemTh, formatGrowMinutesTh, STORE_META } from "./economy-model.js";

describe("economy-model", () => {
  it("describes crops, seeds, tools, and fertilizers in Thai", () => {
    expect(describeItemTh("seed.spring.fast")).toEqual({ nameTh: "เมล็ดต้นหอม", kind: "seed" });
    expect(describeItemTh("crop.autumn.long")).toEqual({ nameTh: "ฟักทอง", kind: "crop" });
    expect(describeItemTh("tool.hoe.wood")).toEqual({ nameTh: "จอบไม้", kind: "tool" });
    expect(describeItemTh("fertilizer.compost")).toEqual({ nameTh: "ปุ๋ยหมัก (Compost)", kind: "fertilizer" });
    expect(formatGrowMinutesTh(30)).toBe("30 นาที");
    expect(formatGrowMinutesTh(240)).toBe("4 ชม.");
    expect(formatGrowMinutesTh(1440)).toBe("1 วันจริง");
    expect(STORE_META.shippingBin.titleTh).toContain("Shipping Bin");
  });

  it("computes smooth day/night phases, lamp glow, and seasonal/weather particles", () => {
    const dawn = computeAtmosphere("spring", 0, "sunny");
    expect(dawn.phase).toBe("dawn");
    expect(dawn.clockText).toBe("06:00");
    expect(dawn.particleMode).toBe("petals");

    const day = computeAtmosphere("summer", 10, "sunny");
    expect(day.phase).toBe("day");
    expect(day.ambientAlpha).toBe(0);
    expect(day.lampGlowAlpha).toBe(0);
    expect(day.particleMode).toBe("none");

    const dusk = computeAtmosphere("autumn", 18, "sunny");
    expect(dusk.phase).toBe("dusk");
    expect(dusk.lampGlowAlpha).toBeGreaterThan(0.4);
    expect(dusk.particleMode).toBe("leaves");

    const night = computeAtmosphere("winter", 24, "snow");
    expect(night.phase).toBe("night");
    expect(night.ambientAlpha).toBeGreaterThan(0.3);
    expect(night.lampGlowAlpha).toBeGreaterThan(0.8);
    expect(night.particleMode).toBe("snow");
  });
});
