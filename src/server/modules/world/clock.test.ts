import { describe, expect, it } from "vitest";
import { calendar, GAME_DAY_MS, isCutoffAligned, lastCutoff, REAL_DAY_MS, worldDay } from "./clock.js";

// 04:00 ไทย = 21:00 UTC วันก่อนหน้า
const EPOCH = Date.parse("2026-12-10T21:00:00Z");

describe("worldDay", () => {
  it("วันแรก = 0 · ครบ 30 นาทีจริงขึ้นวันใหม่ · ก่อน epoch ติดลบ", () => {
    expect(worldDay(EPOCH, EPOCH)).toBe(0);
    expect(worldDay(EPOCH + GAME_DAY_MS - 1, EPOCH)).toBe(0);
    expect(worldDay(EPOCH + GAME_DAY_MS, EPOCH)).toBe(1);
    expect(worldDay(EPOCH - 1, EPOCH)).toBe(-1);
  });
});

describe("calendar", () => {
  it("วันจริงแรก = เดือน 1 ใบไม้ผลิ ปี 1 · 48 วันเกม", () => {
    expect(calendar(EPOCH, EPOCH)).toMatchObject({ dayOfMonth: 1, month: 1, year: 1, season: "spring", realDay: 0, isNight: false });
    expect(calendar(EPOCH + REAL_DAY_MS - 1, EPOCH)).toMatchObject({ dayOfMonth: 48, month: 1 });
  });
  it("วันจริงที่ 4 = เดือน 4 ฤดูร้อน · วันจริงที่ 13 = ปี 2 เดือน 1", () => {
    expect(calendar(EPOCH + 3 * REAL_DAY_MS, EPOCH)).toMatchObject({ month: 4, season: "summer" });
    expect(calendar(EPOCH + 12 * REAL_DAY_MS, EPOCH)).toMatchObject({ month: 1, year: 2, season: "spring" });
  });
  it("กลางวัน 20 นาทีแรก แล้วกลางคืน 10 นาที", () => {
    expect(calendar(EPOCH + 19 * 60_000, EPOCH).isNight).toBe(false);
    expect(calendar(EPOCH + 20 * 60_000, EPOCH).isNight).toBe(true);
  });
});

describe("lastCutoff (04:00 Asia/Bangkok)", () => {
  it("หลัง 04:00 → วันนี้ 04:00 · ก่อน 04:00 → เมื่อวาน 04:00", () => {
    expect(lastCutoff(Date.parse("2026-12-11T05:00:00Z"))).toBe(Date.parse("2026-12-10T21:00:00Z")); // 12:00 ไทย
    expect(lastCutoff(Date.parse("2026-12-10T20:59:59Z"))).toBe(Date.parse("2026-12-09T21:00:00Z")); // 03:59 ไทย
    expect(lastCutoff(EPOCH)).toBe(EPOCH);
  });
  it("isCutoffAligned", () => {
    expect(isCutoffAligned(EPOCH)).toBe(true);
    expect(isCutoffAligned(EPOCH + 60_000)).toBe(false);
  });
});
