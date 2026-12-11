import { randomInt } from "node:crypto";
import { and, asc, gte, lte } from "drizzle-orm";
import { BALANCE } from "../../../shared/balance-config.js";
import { weatherDays, worldMeta } from "../../db/schema/index.js";
import type { Database, Tx } from "../../db/types.js";
import { isCutoffAligned, lastCutoff } from "./clock.js";
import { weatherOfRealDay, type WeatherKind } from "./weather.js";

export interface WorldMeta { epoch: number; worldSeed: number; cycleNo: number }

/**
 * โหลดสถานะโลก — ครั้งแรกสร้างแถวเดียว: epoch = เวลาตัดรอบล่าสุด (04:00 ไทย), seed สุ่ม
 * ครั้งต่อไปใช้ค่าเดิมเสมอ (`epochOverride` มีผลเฉพาะตอนสร้างครั้งแรก เช่นเทสต์)
 */
export async function initWorld(db: Database, opts: { now?: number; epochOverride?: number; seed?: number } = {}): Promise<WorldMeta> {
  const epoch = opts.epochOverride ?? lastCutoff(opts.now ?? Date.now());
  if (!isCutoffAligned(epoch)) throw new Error(`epoch ต้องตรงเวลาตัดรอบ ${BALANCE.worldCutoff.hourLocal}:00 ${BALANCE.worldCutoff.timeZone}`);
  await db.insert(worldMeta)
    .values({ id: 1, epoch: new Date(epoch), worldSeed: opts.seed ?? randomInt(1, 2 ** 31 - 1) })
    .onConflictDoNothing();
  const [m] = await db.select().from(worldMeta);
  return { epoch: m!.epoch.getTime(), worldSeed: m!.worldSeed, cycleNo: m!.cycleNo };
}

/** บันทึกอากาศวันจริง from..to (ที่ยังไม่มี) แล้วคืนค่าจาก DB — DB คือความจริง (lazy ต้องอิงค่าที่ไม่เปลี่ยน) */
export async function ensureWeather(db: Database | Tx, worldSeed: number, from: number, to: number) {
  const rows = [];
  for (let d = Math.max(0, from); d <= to; d++) rows.push({ day: d, kind: weatherOfRealDay(worldSeed, d) });
  if (rows.length) await db.insert(weatherDays).values(rows).onConflictDoNothing();
  return db.select({ day: weatherDays.day, kind: weatherDays.kind }).from(weatherDays)
    .where(and(gte(weatherDays.day, from), lte(weatherDays.day, to))).orderBy(asc(weatherDays.day));
}

/** อากาศวันนี้ + พยากรณ์ล่วงหน้า `BALANCE.weather.forecastDays` วันจริง */
export async function forecast(db: Database, meta: WorldMeta, realDay: number): Promise<{ day: number; kind: WeatherKind }[]> {
  return ensureWeather(db, meta.worldSeed, realDay, realDay + BALANCE.weather.forecastDays);
}
