import { describe, expect, it } from "vitest";
import { BALANCE } from "../../../shared/balance-config.js";
import { seasonWeather, weatherOfRealDay } from "./weather.js";

const count = (a: string[], k: string) => a.filter((x) => x === k).length;

describe("seasonWeather", () => {
  it("จำนวนวันฝน/หิมะต่อฤดูตาม BALANCE เสมอ (ทดสอบ 200 seed)", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const [sp, su, au, wi] = [0, 1, 2, 3].map((s) => seasonWeather(seed, s));
      expect(count(sp!, "rain")).toBe(BALANCE.weather.rainDaysPerSeason.spring);
      expect(count(su!, "storm")).toBe(BALANCE.weather.rainDaysPerSeason.summer);
      expect(count(au!, "rain")).toBe(BALANCE.weather.rainDaysPerSeason.autumn);
      expect(count(wi!, "snow")).toBe(BALANCE.weather.snowDaysPerWinter);
      expect(count(wi!, "rain")).toBe(0);
    }
  });
  it("seed เดิม = ผลเดิม · seed ต่างกันได้วันฝนต่างกัน", () => {
    expect(seasonWeather(42, 7)).toEqual(seasonWeather(42, 7));
    const spots = new Set(Array.from({ length: 30 }, (_, s) => seasonWeather(s, 0).indexOf("rain")));
    expect(spots.size).toBe(3);
  });
  it("weatherOfRealDay ตรงกับ seasonWeather", () => {
    expect([3, 4, 5].map((d) => weatherOfRealDay(9, d))).toEqual(seasonWeather(9, 1));
  });
});
