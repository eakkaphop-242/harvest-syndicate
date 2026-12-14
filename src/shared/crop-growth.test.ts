import { describe, expect, it } from "vitest";
import { BALANCE } from "./balance-config.js";
import { growNeedMs, mergeWetIntervals, plotState, type PlotInput, type WetInterval } from "./crop-growth.js";

const MIN = 60_000, H = 60 * MIN;
const T0 = Date.UTC(2026, 11, 14);
const C = BALANCE.crops;
const WET = C.soilWetRealHours * H, GRACE = C.firstWaterGraceRealMinutes * MIN, WITHER = C.seasonChangeGraceRealHours * H;
const LONG = C.slots.long.growRealMinutes * MIN, FAST = C.slots.fast.growRealMinutes * MIN;
const REGROW = C.slots.regrow.growRealMinutes * MIN, AGAIN = C.slots.regrow.regrowRealMinutes * MIN;
/** รดตอน T0 + แต่ละค่า */
const water = (...at: number[]): WetInterval[] => at.map((a) => ({ fromMs: T0 + a, toMs: T0 + a + WET }));
const at = (o: Partial<PlotInput>, after: number) => plotState({ slot: "long", plantedAtMs: T0, wet: [], ...o }, T0 + after);

describe("mergeWetIntervals", () => {
  it("รวมช่วงซ้อน/ติดกัน/ซ้อนใน · เรียงให้ · ไม่แก้ของเดิม · ตัดช่วงว่าง", () => {
    const list = [{ fromMs: 50, toMs: 60 }, { fromMs: 0, toMs: 10 }, { fromMs: 5, toMs: 20 }, { fromMs: 20, toMs: 30 }, { fromMs: 6, toMs: 7 }, { fromMs: 40, toMs: 40 }];
    const copy = structuredClone(list);
    expect(mergeWetIntervals(list)).toEqual([{ fromMs: 0, toMs: 30 }, { fromMs: 50, toMs: 60 }]);
    expect(list).toEqual(copy);
    expect(mergeWetIntervals([])).toEqual([]);
  });
});

describe("การโต", () => {
  it.each(["fast", "medium", "regrow", "long"] as const)("%s: ชุ่มตลอด → สุกตรงเวลาพอดี ไม่ก่อน", (slot) => {
    const need = C.slots[slot].growRealMinutes * MIN, wet = water(0, WET, 2 * WET);
    expect(at({ slot, wet }, need - 1).ready).toBe(false);
    expect(at({ slot, wet }, need)).toMatchObject({ ready: true, progress: 1, grownMs: need, wateredWholeTime: true });
  });

  it("ไม่รดเลย = ไม่โต ไม่ตาย", () => {
    expect(at({}, 60 * H)).toMatchObject({ grownMs: 0, progress: 0, ready: false, dry: true, withered: false, wateredWholeTime: false });
  });

  it("แห้งกลางทาง: หยุดแล้วโตต่อเมื่อรดใหม่ · ช่วงแห้งไม่นับ", () => {
    const wet = water(0, WET + 10 * H);
    expect(at({ wet }, WET + 9 * H)).toMatchObject({ grownMs: WET, progress: 0.5, dry: true });
    expect(at({ wet }, LONG + 10 * H - 1).ready).toBe(false);
    expect(at({ wet }, LONG + 10 * H)).toMatchObject({ ready: true, wateredWholeTime: false });
  });

  it("รดซ้ำตอนยังเปียก ไม่โตเร็วขึ้น แต่ต่ออายุดินชุ่ม", () => {
    const wet = water(0, 1 * H, 2 * H);
    expect(at({ wet }, 3 * H).grownMs).toBe(3 * H);
    expect(at({ wet }, WET + H).dry).toBe(false);
    expect(at({ wet }, WET + 2 * H).dry).toBe(true); // ครบพอดี = แห้ง
  });

  it("รดก่อนหว่าน: นับเฉพาะหลังหว่าน · ช่วงชุ่มในอนาคต (ฝนทั้งวัน) ยังไม่นับ", () => {
    expect(at({ wet: [{ fromMs: T0 - 5 * H, toMs: T0 + 100 * H }] }, 4 * H).grownMs).toBe(4 * H);
    expect(at({ wet: water(10 * H) }, 4 * H)).toMatchObject({ grownMs: 0, dry: true });
  });

  it("ปุ๋ยหมักลดเวลาเฉพาะรอบโตแรก", () => {
    const m = C.fertilizer.compost.growTimeMultiplier;
    expect(at({ slot: "fast", fertilizer: "compost", wet: water(0) }, FAST * m - 1).ready).toBe(false);
    expect(at({ slot: "fast", fertilizer: "compost", wet: water(0) }, FAST * m).ready).toBe(true);
    expect(growNeedMs("regrow", false, "compost")).toBe(REGROW * m);
    expect(growNeedMs("regrow", true, "compost")).toBe(AGAIN);
    expect(growNeedMs("fast", false, "manure")).toBe(FAST);
  });
});

describe("รดครบตลอดช่วงโต (wateredWholeTime)", () => {
  it("ผ่อนผันหว่าน→รดครั้งแรก: พอดีผ่าน · เกิน 1 ms ไม่ผ่าน", () => {
    expect(at({ slot: "fast", wet: water(GRACE) }, GRACE + FAST)).toMatchObject({ ready: true, wateredWholeTime: true });
    expect(at({ slot: "fast", wet: water(GRACE + 1) }, GRACE + 1 + FAST)).toMatchObject({ ready: true, wateredWholeTime: false });
    expect(at({ slot: "fast" }, GRACE).wateredWholeTime).toBe(true); // ยังรดทัน
    expect(at({ slot: "fast" }, GRACE + 1).wateredWholeTime).toBe(false);
  });

  it("รดต่อก่อนแห้งหรือพอดีแห้ง = ครบ · ขาดไป 1 ms = ไม่ครบ", () => {
    expect(at({ wet: water(0, WET) }, LONG)).toMatchObject({ ready: true, wateredWholeTime: true });
    expect(at({ wet: water(0, WET + 1) }, LONG + 1)).toMatchObject({ ready: true, wateredWholeTime: false });
  });

  it("ดินแห้งหลังสุกแล้วไม่เสียดาว", () => {
    expect(at({ slot: "fast", wet: water(0) }, 60 * H)).toMatchObject({ ready: true, dry: true, wateredWholeTime: true });
  });
});

describe("พืชเก็บซ้ำ", () => {
  const harvested = 30 * H;
  it("รอบ 2 นับเวลาจากตอนเก็บ และใช้ regrowRealMinutes", () => {
    const o = { slot: "regrow" as const, lastHarvestAtMs: T0 + harvested, wet: water(0, WET, 2 * WET) };
    expect(at(o, harvested).grownMs).toBe(0);
    expect(at(o, harvested + AGAIN - 1).ready).toBe(false);
    expect(at(o, harvested + AGAIN)).toMatchObject({ ready: true, wateredWholeTime: true });
  });

  it("รดครบนับแยกรอบ: รอบแรกขาดน้ำ รอบสองรดครบได้", () => {
    const wet = water(0, WET + 5 * H, 2 * WET + 5 * H); // แห้ง 5 ชม.ในรอบแรก
    expect(at({ slot: "regrow", wet: water(2 * H) }, 2 * H + REGROW).wateredWholeTime).toBe(false);
    expect(at({ slot: "regrow", lastHarvestAtMs: T0 + harvested, wet }, harvested + AGAIN)).toMatchObject({ ready: true, wateredWholeTime: true });
  });
});

describe("สิ้นฤดู", () => {
  const end = 20 * H, seasonEndMs = T0 + end;
  it("ผักดิบหยุดโตตั้งแต่สิ้นฤดู แล้วเหี่ยวเมื่อครบผ่อนผัน", () => {
    const o = { wet: water(0, WET, 2 * WET), seasonEndMs };
    expect(at(o, end + 10 * H)).toMatchObject({ grownMs: end, ready: false, withered: false });
    expect(at(o, end + WITHER - 1).withered).toBe(false);
    expect(at(o, end + WITHER)).toMatchObject({ withered: true, ready: false });
  });

  it("ผักสุกเก็บได้ตลอดช่วงผ่อนผัน แล้วเหี่ยว", () => {
    const o = { slot: "fast" as const, wet: water(0), seasonEndMs };
    expect(at(o, end + WITHER - 1)).toMatchObject({ ready: true, wateredWholeTime: true });
    expect(at(o, end + WITHER)).toMatchObject({ ready: false, withered: true });
  });

  it("สุกพอดีตอนสิ้นฤดู = ทัน · ช้าไป 1 ms = ไม่ทัน", () => {
    expect(at({ slot: "fast", wet: water(0), seasonEndMs: T0 + FAST }, FAST + H).ready).toBe(true);
    expect(at({ slot: "fast", wet: water(0), seasonEndMs: T0 + FAST - 1 }, FAST + H).ready).toBe(false);
  });

  it("พืชเก็บซ้ำที่เก็บในช่วงผ่อนผัน ไม่ออกรอบใหม่", () => {
    const o = { slot: "regrow" as const, lastHarvestAtMs: seasonEndMs + H, wet: water(0, WET, 2 * WET), seasonEndMs };
    expect(at(o, end + WITHER - 1)).toMatchObject({ grownMs: 0, ready: false });
  });
});
