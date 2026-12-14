import { describe, expect, it } from "vitest";
import { BALANCE } from "./balance-config.js";
import { agedHoursAt, effectiveQuality, freshView, freshness, freshnessValueRatio, type StoreKind } from "./spoilage.js";

const { dropQualityRealHours: DROP, rotRealHours: ROT } = BALANCE.spoilage;
const H = 3_600_000;
const only = (kind: StoreKind, hours: number) => freshness([{ kind, fromMs: 0 }], hours * H);

describe("freshness", () => {
  it("กระเป๋าล้วน: ครบ 24 ชม. ลดดาว · ครบ 48 ชม. เน่า (ขอบเวลาพอดี)", () => {
    expect(only("backpack", 0)).toEqual({ agedHours: 0, qualityDrops: 0, rotten: false });
    expect(only("backpack", DROP - 0.01)).toMatchObject({ qualityDrops: 0, rotten: false });
    expect(only("backpack", DROP)).toMatchObject({ qualityDrops: 1, rotten: false });
    expect(only("backpack", ROT - 0.01)).toMatchObject({ qualityDrops: 1, rotten: false });
    expect(only("backpack", ROT)).toEqual({ agedHours: ROT, qualityDrops: 1, rotten: true });
  });
  it("กล่อง/Silo/Barn/Bin/แผง ช้าลงครึ่งหนึ่ง · ตู้เย็นหยุด", () => {
    for (const k of ["storageBox", "silo", "barn", "shippingBin", "farmStall"] as const) {
      expect(only(k, 2 * DROP - 0.1).qualityDrops).toBe(0);
      expect(only(k, 2 * DROP).qualityDrops).toBe(1);
      expect(only(k, 2 * ROT).rotten).toBe(true);
    }
    expect(only("fridge", 9999)).toEqual({ agedHours: 0, qualityDrops: 0, rotten: false });
  });
  it("ย้ายที่เก็บ: กระเป๋า 10 → กล่อง 10 → ตู้เย็น 100 → กระเป๋า 10 = 25 ชม.", () => {
    const seg = [
      { kind: "backpack", fromMs: 0, toMs: 10 * H }, { kind: "storageBox", fromMs: 10 * H, toMs: 20 * H },
      { kind: "fridge", fromMs: 20 * H, toMs: 120 * H }, { kind: "backpack", fromMs: 120 * H },
    ] as const;
    expect(freshness(seg, 130 * H).agedHours).toBe(25);
    expect(freshness(seg, 15 * H).agedHours).toBe(12.5); // ถามย้อนเวลา: ช่วงอนาคตไม่นับ
  });
  it("ค้างค่าไฟ 20 ชม. ส่งช่วงนั้นเป็น storageBox", () => {
    expect(freshness([{ kind: "fridge", fromMs: 0, toMs: 50 * H }, { kind: "storageBox", fromMs: 50 * H, toMs: 70 * H }, { kind: "fridge", fromMs: 70 * H }], 200 * H).agedHours).toBe(10);
  });
});

describe("ดาวหลังคิดความสด", () => {
  it("ลด 1 ระดับครั้งเดียว · 1★ ไม่ต่ำกว่า 1★ · เน่า", () => {
    const f = (h: number) => only("backpack", h);
    expect(([1, 2, 3, 4, 5] as const).map((q) => effectiveQuality(q, f(0)))).toEqual([1, 2, 3, 4, 5]);
    expect(([1, 2, 3, 4, 5] as const).map((q) => effectiveQuality(q, f(ROT - 1)))).toEqual([1, 1, 2, 3, 4]);
    expect(effectiveQuality(5, f(ROT))).toBe("rotten");
  });
  it("แถวใน DB: อายุเดิม + เวลาในที่เก็บปัจจุบัน · เมล็ดไม่เน่า · ป้ายเน่าชนะอายุ", () => {
    const row = { itemId: "crop.spring.fast", star: 4, rotten: false, agedSeconds: 20 * 3600, agedAt: new Date(0) };
    expect(agedHoursAt(row, "silo", 10 * H)).toBe(25);
    expect(freshView(row, "silo", 10 * H)).toEqual({ stage: "downgraded", star: 3, rotten: false, agedHours: 25 });
    expect(freshView(row, "fridge", 999 * H)).toMatchObject({ stage: "fresh", star: 4 });
    expect(freshView(row, "backpack", 28 * H)).toMatchObject({ stage: "rotten", rotten: true });
    expect(freshView({ ...row, rotten: true }, "fridge", 0).stage).toBe("rotten");
    expect(freshView({ ...row, itemId: "seed.spring.fast", star: null }, "backpack", 999 * H)).toMatchObject({ stage: "fresh", star: null });
  });
  it("ตัวคูณมูลค่า 1 / 0.5 / 0", () => {
    expect((["fresh", "downgraded", "rotten"] as const).map(freshnessValueRatio)).toEqual([1, 0.5, 0]);
  });
});
