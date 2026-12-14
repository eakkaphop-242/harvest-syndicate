import { describe, expect, it } from "vitest";
import { BALANCE } from "./balance-config.js";
import { addToBackpack, backpackSlots, canStack, stackLimit, storeCapacity, upgradePrice, type Stack } from "./inventory.js";

const { backpack: B, silo: SILO } = BALANCE.storage;
const { dropQualityRealHours: DROP, rotRealHours: ROT } = BALANCE.spoilage;
const CROP = "crop.spring.fast", SEED = "seed.spring.fast", TOOL = "tool.hoe.wood";
const crop = (count: number, o: Partial<Stack> = {}): Stack => ({ itemId: CROP, star: 3, rotten: false, count, agedHours: 0, ...o });
const thing = (itemId: string, count: number): Stack => ({ itemId, star: null, rotten: false, count, agedHours: 0 });
const add = (slots: (Stack | null)[], s: Stack, level = 0) => addToBackpack(slots, s, level);
const used = (slots: (Stack | null)[]) => slots.filter((x) => x) as Stack[];

describe("ความจุ", () => {
  it("กระเป๋า 12 → 24 → 36 แล้วตัน · ราคา 3,000 / 12,000", () => {
    expect([-1, 0, 1, 2, 3, 99].map(backpackSlots)).toEqual([12, 12, 24, 36, 36, 36]);
    expect([0, 1, 2].map(upgradePrice)).toEqual([3000, 12000, null]);
  });
  it("Silo/Barn นับเป็นชิ้น: Demo ล็อกที่เริ่มต้น · เปิดอัปเกรดเมื่อส่งเพดาน", () => {
    expect(storeCapacity("silo")).toBe(SILO.startItems);
    expect(storeCapacity("barn", 5)).toBe(BALANCE.storage.barn.startItems);
    expect(storeCapacity("silo", 2, 3)).toBe(SILO.startItems + 2 * SILO.itemsPerUpgrade);
    expect(storeCapacity("silo", 9, 3)).toBe(SILO.startItems + 3 * SILO.itemsPerUpgrade);
  });
  it("ขนาดกอง: ผัก/เมล็ด/ปุ๋ย 30 · เครื่องมือ 1", () => {
    expect([CROP, SEED, "fertilizer.compost", TOOL].map(stackLimit)).toEqual([B.stackSize, B.nonCropStackSize, B.nonCropStackSize, B.toolStackSize]);
  });
});

describe("รวมกอง", () => {
  it("ดาวเดียวกันรวมกัน · คนละดาว/คนละชนิด/เน่า แยกช่อง", () => {
    let { slots } = add([], crop(5));
    for (const s of [crop(5), crop(5, { star: 4 }), crop(5, { itemId: "crop.spring.long" }), crop(5, { rotten: true })]) ({ slots } = add(slots, s));
    expect(used(slots).map((x) => [x.itemId, x.star, x.rotten, x.count])).toEqual([
      [CROP, 3, false, 10], [CROP, 4, false, 5], ["crop.spring.long", 3, false, 5], [CROP, 3, true, 5],
    ]);
    expect(slots).toHaveLength(B.startSlots);
  });

  it("ทั้งกองใช้อายุของชิ้นที่เก่าที่สุด ไม่ว่าใส่ลำดับไหน", () => {
    expect(used(add([crop(1, { agedHours: 10 })], crop(1)).slots)[0]).toMatchObject({ count: 2, agedHours: 10 });
    expect(used(add([crop(1)], crop(1, { agedHours: 10 })).slots)[0]).toMatchObject({ count: 2, agedHours: 10 });
  });

  it("ผักสดไม่รวมกับกองที่ถึงขั้นลดดาว/เน่าแล้ว (ขอบเวลาพอดี)", () => {
    expect(canStack(crop(1), crop(1, { agedHours: DROP - 0.01 }))).toBe(true);
    expect(canStack(crop(1), crop(1, { agedHours: DROP }))).toBe(false);
    expect(canStack(crop(1, { agedHours: DROP }), crop(1, { agedHours: ROT - 0.01 }))).toBe(true);
    expect(canStack(crop(1, { agedHours: DROP }), crop(1, { agedHours: ROT }))).toBe(false);
    expect(canStack(crop(1, { rotten: true }), crop(1, { agedHours: ROT }))).toBe(true); // เน่าเหมือนกัน
    expect(used(add([crop(1, { agedHours: ROT })], crop(1, { rotten: true })).slots)).toEqual([crop(2, { agedHours: ROT, rotten: true })]);
  });

  it("เมล็ด/ปุ๋ย (star = null) ไม่เน่า เก่าแค่ไหนก็รวมได้", () => {
    expect(used(add([{ ...thing(SEED, 8), agedHours: 500 }], thing(SEED, 4)).slots)).toEqual([{ ...thing(SEED, 12), agedHours: 500 }]);
  });

  it("เครื่องมือกองไม่ได้: 2 ชิ้น = 2 ช่อง", () => {
    expect(used(add([thing(TOOL, 1)], thing(TOOL, 2)).slots).map((x) => x.count)).toEqual([1, 1, 1]);
  });
});

describe("เต็ม/ล้น", () => {
  it("กองเต็ม 30 แล้วเปิดช่องใหม่ · เติมกองที่ยังไม่เต็มก่อน", () => {
    const { slots, overflow } = add([null, crop(B.stackSize - 2)], crop(5));
    expect(overflow).toBeNull();
    expect(slots.slice(0, 3).map((x) => x?.count ?? null)).toEqual([3, B.stackSize, null]);
    expect(used(add([], crop(70)).slots).map((x) => x.count)).toEqual([30, 30, 10]);
  });

  it("เต็มทุกช่อง → overflow · เหลือที่บางส่วน → ใส่เท่าที่ได้ที่เหลือคืน", () => {
    const full = Array.from({ length: B.startSlots }, () => thing(TOOL, 1) as Stack | null);
    expect(add(full, crop(4)).overflow).toEqual(crop(4));
    full[3] = crop(B.stackSize - 1);
    const r = add(full, crop(4));
    expect(r.overflow).toEqual(crop(3));
    expect(r.slots[3]!.count).toBe(B.stackSize);
  });

  it("ของค้างเกินช่องที่มี: ไม่หาย เติมกองเดิมได้ แต่ไม่เปิดช่องใหม่นอกเขต", () => {
    const slots: (Stack | null)[] = Array.from({ length: B.startSlots + 2 }, (_, i) => (i < B.startSlots ? thing(TOOL, 1) : null));
    slots[B.startSlots] = crop(1);
    const r = add(slots, crop(B.stackSize));
    expect(r.slots[B.startSlots]!.count).toBe(B.stackSize);
    expect(r.slots[B.startSlots + 1]).toBeNull();
    expect(r.overflow!.count).toBe(1);
    expect(add(slots, crop(B.stackSize), 1).overflow).toBeNull(); // อัปเกรดแล้วมีที่
  });

  it("ไม่แก้ของเดิม และจำนวนรวมไม่หายไม่งอก", () => {
    const slots = [crop(29), null, crop(10, { star: 1 })];
    const copy = structuredClone(slots);
    for (const n of [1, 30, 200, 400]) {
      const r = add(slots, crop(n));
      expect(used(r.slots).reduce((a, x) => a + x.count, 0) + (r.overflow?.count ?? 0)).toBe(39 + n);
      expect(used(r.slots).every((x) => x.count <= B.stackSize)).toBe(true);
    }
    expect(slots).toEqual(copy);
  });
});
