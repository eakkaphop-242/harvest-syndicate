import { describe, expect, it } from "vitest";
import { BALANCE } from "./balance-config.js";
import { canFertilize, compostFromRotten } from "./fertilizer.js";

describe("canFertilize", () => {
  it("ดินพรวนแล้ว ยังไม่หว่าน ยังไม่ใส่ = ได้", () => {
    expect(canFertilize({ tilled: true }, "compost")).toEqual({ ok: true });
  });
  it("ยังไม่พรวน · ใส่แล้ว (สูตรเดิมหรือสูตรอื่น) · หว่านแล้ว = ไม่ได้", () => {
    expect(canFertilize({ tilled: false }, "compost").code).toBe("NOT_TILLED");
    for (const f of ["compost", "manure"] as const) expect(canFertilize({ tilled: true, fertilizer: f }, "compost").code).toBe("ALREADY_FERTILIZED");
    expect(canFertilize({ tilled: true, plantedAtMs: 0 }, "compost").code).toBe("ALREADY_PLANTED");
    expect(canFertilize({ tilled: true, fertilizer: "compost", plantedAtMs: 1 }, "compost").code).toBe("ALREADY_FERTILIZED");
  });
});

describe("compostFromRotten", () => {
  it("2 ชิ้น = 1 ถุง เศษไม่นับ", () => {
    const n = BALANCE.crops.fertilizer.compost.rottenPerBag;
    expect([0, n - 1, n, 2 * n + 1, -5].map((c) => compostFromRotten(c))).toEqual([0, 0, 1, 2, 0]);
    expect(compostFromRotten(9, 4)).toBe(2);
  });
});
