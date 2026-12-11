import { describe, expect, it } from "vitest";
import { BALANCE } from "../../../shared/balance-config.js";
import { config } from "../../core/config.js";
import { worldDay } from "./clock.js";

const EPOCH = Date.parse(config.WORLD_EPOCH);
const DAY_MS = BALANCE.gameDayRealMinutes * 60_000;

describe("worldDay", () => {
  it("วันแรก = 0 ตั้งแต่ epoch จนก่อนครบ 1 วันเกม", () => {
    expect(worldDay(EPOCH)).toBe(0);
    expect(worldDay(EPOCH + DAY_MS - 1)).toBe(0);
  });

  it("ครบ 30 นาทีจริงขึ้นวันใหม่", () => {
    expect(worldDay(EPOCH + DAY_MS)).toBe(1);
    expect(worldDay(EPOCH + 48 * DAY_MS)).toBe(48);
  });

  it("ก่อน epoch เป็นค่าติดลบ (ไม่ปัดเป็น 0)", () => {
    expect(worldDay(EPOCH - 1)).toBe(-1);
  });
});
