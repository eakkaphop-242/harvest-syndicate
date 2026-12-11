import { sql } from "drizzle-orm";
import { pgTable, smallint, integer, text, primaryKey, check } from "drizzle-orm/pg-core";
import { tstz } from "./core.js";

/** สถานะโลก 1 แถว (มติ docs/tech/19 ข้อ 0.2) — epoch อยู่ที่นี่ ไม่อยู่ใน env (เปลี่ยน env แล้วเวลาไม่กระโดด) */
export const worldMeta = pgTable("world_meta", {
  id: smallint("id").primaryKey().default(1),
  /** เริ่มโลก — ตรงเวลาตัดรอบเสมอ (04:00 ไทย) */
  epoch: tstz("epoch").notNull(),
  /** seed สุ่มอากาศ ฯลฯ — ได้ผลเดิมทุกครั้ง */
  worldSeed: integer("world_seed").notNull(),
  /** รอบรีเซ็ต 36 วัน (งานรีเซ็ตยังไม่เคาะ — ตอนนี้คงที่ 0) */
  cycleNo: integer("cycle_no").notNull().default(0),
  createdAt: tstz("created_at").notNull().defaultNow(),
}, (t) => [check("world_meta_single_row", sql`${t.id} = 1`)]);

/** อากาศ 1 แถวต่อวันจริง (= 1 เดือนเกม) · `day` = ลำดับวันจริงนับจาก epoch */
export const weatherDays = pgTable("weather_days", {
  day: integer("day").primaryKey(),
  kind: text("kind").$type<"sunny" | "rain" | "storm" | "snow">().notNull(),
  createdAt: tstz("created_at").notNull().defaultNow(),
}, (t) => [check("weather_kind", sql`${t.kind} in ('sunny','rain','storm','snow')`)]);

/** งานตามรอบที่ทำแล้ว — คู่ (job, period_key) ห้ามซ้ำ → รันซ้ำ/restart แล้วไม่เบิ้ล */
export const jobRuns = pgTable("job_runs", {
  job: text("job").notNull(),
  /** ลำดับงวดนับจาก epoch (เช่น วันจริงที่ / รอบ Bin ที่) */
  periodKey: integer("period_key").notNull(),
  ranAt: tstz("ran_at").notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.job, t.periodKey] })]);
