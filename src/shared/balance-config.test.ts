import { describe, expect, it } from "vitest";
import { BALANCE } from "./balance-config.js";

// เทสความสอดคล้องระหว่างมติ — ไม่ได้ล็อกตัวเลข แต่จับกรณีแก้ค่าหนึ่งแล้วลืมแก้อีกค่าที่ผูกกัน (docs/core/14)
describe("BALANCE ความสอดคล้องของเวลา", () => {
  it("1 วันเกม = กลางวัน + กลางคืน", () => {
    expect(BALANCE.daylightRealMinutes + BALANCE.nightRealMinutes).toBe(BALANCE.gameDayRealMinutes);
  });

  it("1 เดือนเกม = 1 วันจริง (24 ชม.)", () => {
    expect(BALANCE.calendar.monthDays * BALANCE.gameDayRealMinutes).toBe(24 * 60);
  });

  it("1 ฤดู = monthsPerSeason × monthDays และ 12 เดือน = 4 ฤดู", () => {
    expect(BALANCE.calendar.monthsPerSeason * BALANCE.calendar.monthDays).toBe(BALANCE.seasonDays);
    expect(BALANCE.calendar.monthsPerYear / BALANCE.calendar.monthsPerSeason).toBe(4);
  });

  it("รอบ Shipping Bin หาร 24 ชม. ลงตัว และเวลาตัดรอบอยู่ใน 0–23", () => {
    expect(24 % BALANCE.shippingBinCutoffHours).toBe(0);
    expect(BALANCE.worldCutoff.hourLocal).toBeGreaterThanOrEqual(0);
    expect(BALANCE.worldCutoff.hourLocal).toBeLessThan(24);
  });
});

describe("BALANCE คุณภาพ & ปุ๋ย", () => {
  it("ตัวคูณราคา 5 ดาว เริ่มที่ 1 และเพิ่มขึ้นเรื่อยๆ", () => {
    const m = BALANCE.crops.starPriceMultiplier;
    expect(m).toHaveLength(5);
    expect(m[0]).toBe(1);
    for (let i = 1; i < m.length; i++) expect(m[i]).toBeGreaterThan(m[i - 1]);
  });

  it("โอกาส 3★ ขึ้นไปของทุกสูตรไม่เกินเพดานปุ๋ย", () => {
    const cap = BALANCE.crops.fertilizer.highStarChanceCap;
    const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
    expect(sum(BALANCE.crops.qualityChanceWatered)).toBeLessThanOrEqual(cap);
    expect(sum(BALANCE.crops.fertilizer.manure.chanceWatered)).toBeLessThanOrEqual(cap);
    expect(sum(BALANCE.crops.fertilizer.fishEmulsion.chanceWatered)).toBeLessThanOrEqual(cap);
  });
});

describe("BALANCE Stamina & บิล", () => {
  it("Stamina ฟื้นเต็มภายในคืนเดียว (≤ 8 ชม.)", () => {
    expect(BALANCE.stamina.max / BALANCE.stamina.regenPerRealHour).toBeLessThanOrEqual(8);
  });

  it("พรวน+รดแปลงเริ่มต้น 16 ช่องผ่านเกณฑ์กัน Alt ในวันแรก", () => {
    const firstDay = 16 * (BALANCE.stamina.cost.till + BALANCE.stamina.cost.water);
    expect(firstDay).toBeGreaterThanOrEqual(BALANCE.antiAlt.minStaminaLast24h);
  });

  it("ค่าปรับเริ่มหลังผ่อนผันหมด", () => {
    const graceDays = BALANCE.absentPlayer.graceRealHours / BALANCE.billingCycleHours;
    expect(BALANCE.absentPlayer.lateFeePerDay[0].fromDay).toBe(graceDays + 1);
  });
});
