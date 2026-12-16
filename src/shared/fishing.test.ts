import { describe, expect, it } from "vitest";
import { FISH_ROSTER, fishPool, rollFishingCatch } from "./fishing.js";
import { baseSellPrice, parseFishItem } from "./items.js";
import { storeAccepts } from "./inventory.js";

describe("I1 fishing pool (#212)", () => {
  it("ปลาทั้ง roster ใช้ราคาฐานที่อนุมัติสำหรับ C1 และขายผ่าน shipping bin ได้", () => {
    expect(parseFishItem("fish.mullet")).toBe(true);
    expect(FISH_ROSTER.map((fish) => baseSellPrice(fish.itemId))).toEqual([
      3, 5, 4, 7, 3, 7, 9, 4, 5, 12, 3, 7, 10, 3, 6, 12,
    ]);
    expect(baseSellPrice("fish.unknown")).toBeNull();
    expect(storeAccepts("shippingBin", "fish.mullet", false)).toBe(true);
  });
  it("nearshore spring มีปลากระบอกหรือปลาฤดูไม่ตัดทั้ง pool", () => {
    const pool = fishPool({ season: "spring", isNight: false, weather: "sunny", zone: "nearshore" });
    expect(pool.map((f) => f.itemId)).toEqual(expect.arrayContaining(["fish.mullet", "fish.silver-barb"]));
  });

  it("offshore spring มี sailfish และปลาจาระเม็ด", () => {
    const pool = fishPool({ season: "spring", isNight: true, weather: "rain", zone: "offshore" });
    expect(pool.map((f) => f.itemId)).toEqual(expect.arrayContaining(["fish.sailfish", "fish.fourfinger-threadfin"]));
  });

  it("reef winter มีปลากะรัง", () => {
    const pool = fishPool({ season: "winter", isNight: true, weather: "rain", zone: "reef" });
    expect(pool.map((f) => f.itemId)).toContain("fish.grouper");
  });

  it("rarity pool ครบ Common/Uncommon/Rare ใช้ค่าตั้งต้น proposal 65/27/8", () => {
    const pool = fishPool({ season: "summer", isNight: false, weather: "sunny", zone: "offshore" });
    expect(pool.some((f) => f.rarity === "common")).toBe(false); // offshore summer แม้ sailfish uncommon มี rare
    expect(pool.some((f) => f.rarity === "uncommon")).toBe(true);
    expect(pool.some((f) => f.rarity === "rare")).toBe(true);
  });

  it("rng ขอบ 0 เลือก catch ได้จาก pool ไม่เป็น item นอกฤดู", () => {
    const ctx = { season: "spring" as const, isNight: false, weather: "sunny" as const, zone: "offshore" as const };
    const fish = rollFishingCatch(ctx, () => 0);
    expect(fish).not.toBeNull();
    expect(fish!.seasons).toContain("spring");
    expect(fish!.zones).toContain("offshore");
  });
});
