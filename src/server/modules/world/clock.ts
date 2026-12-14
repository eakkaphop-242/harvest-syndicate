import { BALANCE } from "../../../shared/balance-config.js";

/**
 * ปฏิทินโลก — ฟังก์ชันล้วน คำนวณจาก epoch (เก็บใน `world_meta`) ไม่มีสถานะ → restart แล้วไม่เพี้ยน
 * epoch ต้องตรงเวลาตัดรอบ (`BALANCE.worldCutoff` 04:00 ไทย) เพื่อให้:
 *   วันจริง = เดือนเกม (48 วันเกม) เริ่ม 04:00 · Bin ตัด 04/10/16/22 · ฤดู = 3 วันจริง
 */
export const GAME_DAY_MS = BALANCE.gameDayRealMinutes * 60_000;
export const REAL_DAY_MS = 24 * 3_600_000;
export const BIN_PERIOD_MS = BALANCE.shippingBinCutoffHours * 3_600_000;
export const BILL_PERIOD_MS = BALANCE.billingCycleHours * 3_600_000;
export const SEASONS = ["spring", "summer", "autumn", "winter"] as const;
export type Season = (typeof SEASONS)[number];

const { monthDays, monthsPerSeason, monthsPerYear } = BALANCE.calendar;
if (monthDays * GAME_DAY_MS !== REAL_DAY_MS) throw new Error("calendar: 1 เดือนเกมต้อง = 1 วันจริง (docs/14)");

/** วันเกมนับจาก epoch (0 = วันแรก) — ก่อน epoch ติดลบ */
export const worldDay = (now: number, epoch: number) => Math.floor((now - epoch) / GAME_DAY_MS);
/** วันจริงนับจาก epoch = เดือนเกมลำดับที่ (ใช้เป็นคีย์อากาศ/บิล) */
export const realDayIndex = (now: number, epoch: number) => Math.floor((now - epoch) / REAL_DAY_MS);
/** ลำดับฤดูนับจาก epoch (0 = ใบไม้ผลิปีแรก) */
export const seasonIndexOfRealDay = (realDay: number) => Math.floor(realDay / monthsPerSeason);
export const seasonOf = (seasonIndex: number): Season => SEASONS[((seasonIndex % 4) + 4) % 4]!;

/** เวลาสิ้นฤดูของฤดูที่ `at` อยู่ (= เริ่มฤดูถัดไป) */
export const seasonEndMs = (at: number, epoch: number) => epoch + (seasonIndexOfRealDay(realDayIndex(at, epoch)) + 1) * monthsPerSeason * REAL_DAY_MS;

export interface CalendarInfo {
  worldDay: number;
  /** วันที่ในเดือน 1–48 */
  dayOfMonth: number;
  /** เดือน 1–12 */
  month: number;
  /** ปีที่ 1, 2, ... */
  year: number;
  season: Season;
  realDay: number;
  /** นาทีจริงที่ผ่านไปในวันเกมนี้ (0–29) — กลางวันก่อน `BALANCE.daylightRealMinutes` แล้วกลางคืน */
  minuteOfDay: number;
  isNight: boolean;
}

export function calendar(now: number, epoch: number): CalendarInfo {
  const wd = worldDay(now, epoch);
  const realDay = realDayIndex(now, epoch);
  const dayInMonth = wd - realDay * monthDays;
  const minuteOfDay = Math.floor((now - epoch - wd * GAME_DAY_MS) / 60_000);
  return {
    worldDay: wd,
    dayOfMonth: dayInMonth + 1,
    month: (((realDay % monthsPerYear) + monthsPerYear) % monthsPerYear) + 1,
    year: Math.floor(realDay / monthsPerYear) + 1,
    season: seasonOf(seasonIndexOfRealDay(realDay)),
    realDay,
    minuteOfDay,
    isNight: minuteOfDay >= BALANCE.daylightRealMinutes,
  };
}

/** offset ของโซนเวลา ณ เวลานั้น (ms) เช่น Asia/Bangkok = +7 ชม. */
export function zoneOffsetMs(timeZone: string, at: number): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(new Date(at));
  const n = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  const asUtc = Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute"), n("second"));
  return asUtc - Math.floor(at / 1000) * 1000;
}

/** เวลาตัดรอบล่าสุดที่ไม่เกิน `now` (เช่น 04:00 ไทยของวันนี้ หรือเมื่อวานถ้ายังไม่ถึง 04:00) */
export function lastCutoff(now: number, cutoff = BALANCE.worldCutoff): number {
  const off = zoneOffsetMs(cutoff.timeZone, now);
  const local = now + off;
  const dayStart = Math.floor(local / REAL_DAY_MS) * REAL_DAY_MS;
  let c = dayStart + cutoff.hourLocal * 3_600_000;
  if (c > local) c -= REAL_DAY_MS;
  return c - off;
}

export const isCutoffAligned = (t: number, cutoff = BALANCE.worldCutoff) => lastCutoff(t, cutoff) === t;
