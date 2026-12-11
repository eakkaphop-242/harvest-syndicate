import { sql } from "drizzle-orm";
import { pgTable, serial, text, integer, bigint, timestamp, jsonb, index, uniqueIndex, check } from "drizzle-orm/pg-core";

/** คอลัมน์เวลาใช้ timestamptz เสมอ (มติ docs/tech/19 ข้อ 0.8) */
export const tstz = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

export const players = pgTable("players", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  /** เงินสด — แก้ได้ทางเดียวคือ `changeCash()` (db/ledger.ts) ซึ่งเขียนแถว ledger ใน Tx เดียวกัน */
  cash: bigint("cash", { mode: "number" }).notNull().default(0),
  /** กันโดนขโมยถึงเวลานี้ (D2/D3) — ระยะเวลายังไม่เคาะ ใส่แค่โครง */
  shieldUntil: tstz("shield_until"),
  lastSeenAt: tstz("last_seen_at"),
  createdAt: tstz("created_at").notNull().defaultNow(),
}, (t) => [check("players_cash_nonneg", sql`${t.cash} >= 0`)]);

/**
 * ทุกการเข้า-ออกของเงินต้องมีแถวที่นี่ (ตรวจย้อน/จับเงินงอก/ดูเงินเฟ้อ)
 * - `ref_type`/`ref_id` = มาจากอะไร เช่น ("bill", "55"), ("ship_bin", "2026-12-11T04")
 * - `idempotency_key` ไม่ซ้ำ → งานตามรอบ/คำสั่งที่ถูกรันซ้ำจะไม่หักเงินเบิ้ล
 * - `balance_after` = ยอดหลังรายการนี้ (ไล่ตรวจได้โดยไม่ต้องรวมทั้งตาราง)
 */
export const economyLedger = pgTable("economy_ledger", {
  id: serial("id").primaryKey(),
  playerId: integer("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  delta: bigint("delta", { mode: "number" }).notNull(),
  balanceAfter: bigint("balance_after", { mode: "number" }).notNull(),
  reason: text("reason").notNull(),
  refType: text("ref_type"),
  refId: text("ref_id"),
  idempotencyKey: text("idempotency_key"),
  createdAt: tstz("created_at").notNull().defaultNow(),
}, (t) => [
  index("ledger_player_idx").on(t.playerId, t.createdAt),
  uniqueIndex("ledger_idempotency_key_uq").on(t.idempotencyKey),
  index("ledger_ref_idx").on(t.refType, t.refId),
]);

/** เหตุการณ์สำหรับสรุป meta รายสัปดาห์ */
export const telemetryEvents = pgTable("telemetry_events", {
  id: serial("id").primaryKey(),
  type: text("type").notNull(),
  playerId: integer("player_id"),
  payload: jsonb("payload"),
  createdAt: tstz("created_at").notNull().defaultNow(),
}, (t) => [index("telemetry_type_idx").on(t.type, t.createdAt)]);

/**
 * เหตุการณ์ที่ผู้เล่นควรรู้ (ใช้ทำ Absence Summary ตอนล็อกอิน — docs/game-design/03 ข้อ 3.1)
 * kind เช่น "bin.sold", "bill.paid", "bill.lateFee", "bill.seized", "bill.warn" · การถูกขโมยอ่านจาก theft_events
 */
export const playerEvents = pgTable("player_events", {
  id: serial("id").primaryKey(),
  playerId: integer("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  /** เงินที่เกี่ยวข้อง (+ ได้ / − เสีย) */
  amount: bigint("amount", { mode: "number" }).notNull().default(0),
  payload: jsonb("payload"),
  createdAt: tstz("created_at").notNull().defaultNow(),
}, (t) => [index("player_events_player_time_idx").on(t.playerId, t.createdAt)]);
