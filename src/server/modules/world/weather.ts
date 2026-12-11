import { BALANCE } from "../../../shared/balance-config.js";
import { seasonOf, type Season } from "./clock.js";

/**
 * อากาศรายวันจริง (= 1 เดือนเกม) ทั้งเซิร์ฟ — มติ 2026-12-10 (BALANCE.weather)
 * แต่ละฤดู (3 วันจริง) มีจำนวนวันฝน/หิมะแน่นอน สุ่มแค่ "วันไหน" ด้วย seed ของโลก
 * → ผลเหมือนเดิมทุกครั้งที่คำนวณ แล้วบันทึกลง `weather_days` (ON CONFLICT DO NOTHING)
 */
export type WeatherKind = "sunny" | "rain" | "storm" | "snow";

/** PRNG แบบ seed (mulberry32) */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const mix = (a: number, b: number) => (Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be59b, 0xc2b2ae35)) >>> 0;

/** อากาศของทั้งฤดู (ยาว monthsPerSeason) — index 0 = วันจริงแรกของฤดู */
export function seasonWeather(worldSeed: number, seasonIndex: number): WeatherKind[] {
  const season: Season = seasonOf(seasonIndex);
  const w = BALANCE.weather;
  const days = BALANCE.calendar.monthsPerSeason;
  const rain = w.rainDaysPerSeason[season];
  const snow = season === "winter" ? w.snowDaysPerWinter : 0;
  if (rain + snow > days) throw new Error(`weather: ${season} มีวันฝน+หิมะเกินจำนวนวันในฤดู`);
  const rainKind: WeatherKind = season === "summer" && w.summerRainIsStorm ? "storm" : "rain";
  const kinds: WeatherKind[] = [...Array(rain).fill(rainKind), ...Array(snow).fill("snow"), ...Array(days - rain - snow).fill("sunny")];
  const r = rng(mix(worldSeed, seasonIndex));
  for (let i = kinds.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [kinds[i], kinds[j]] = [kinds[j]!, kinds[i]!];
  }
  return kinds;
}

/** อากาศของวันจริงหนึ่งวัน (คำนวณล้วน — ฝั่ง DB ใช้ค่านี้บันทึก) */
export function weatherOfRealDay(worldSeed: number, realDay: number): WeatherKind {
  const days = BALANCE.calendar.monthsPerSeason;
  const s = Math.floor(realDay / days);
  return seasonWeather(worldSeed, s)[realDay - s * days]!;
}
