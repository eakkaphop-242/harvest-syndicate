import { sql } from "drizzle-orm";
import { pgTable, serial, text, integer, bigint, doublePrecision, timestamp, jsonb, index, uniqueIndex, check } from "drizzle-orm/pg-core";
import { DEFAULT_CHARACTER_APPEARANCE, type CharacterAppearance } from "../../../shared/protocol.js";

/** คอลัมน์เวลาใช้ timestamptz เสมอ (มติ docs/tech/19 ข้อ 0.8) */
export const tstz = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

export const players = pgTable("players", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  appearance: jsonb("appearance").$type<CharacterAppearance>().notNull().default(sql.raw(`'${JSON.stringify(DEFAULT_CHARACTER_APPEARANCE)}'::jsonb`)),
  /** เงินสด — แก้ได้ทางเดียวคือ `changeCash()` (db/ledger.ts) ซึ่งเขียนแถว ledger ใน Tx เดียวกัน */
  cash: bigint("cash", { mode: "number" }).notNull().default(0),
  /** กันโดนขโมยถึงเวลานี้ (D2/D3) — ระยะเวลายังไม่เคาะ ใส่แค่โครง */
  shieldUntil: tstz("shield_until"),
  lastSeenAt: tstz("last_seen_at"),
  /** Stamina ณ `stamina_at` (ฟื้นแบบ lazy ตามกติกา #75) — null = ยังไม่เคยใช้ = เต็มหลอด */
  stamina: doublePrecision("stamina"),
  staminaAt: tstz("stamina_at"),
  createdAt: tstz("created_at").notNull().defaultNow(),
}, (t) => [
  check("players_cash_nonneg", sql`${t.cash} >= 0`),
  check("players_appearance_valid", sql`
    jsonb_typeof(${t.appearance}) = 'object'
    AND ${t.appearance} ?& ARRAY['gender', 'skinTone', 'eyeColor', 'hairStyle', 'hairColor', 'headwear', 'glasses', 'topStyle', 'topColor', 'bottomStyle', 'bottomColor', 'shoeStyle', 'shoeColor']
    AND ${t.appearance}->>'gender' IN ('male', 'female', 'unspecified')
    AND ${t.appearance}->>'skinTone' IN ('porcelain', 'fair', 'warm', 'tan', 'brown', 'deep')
    AND ${t.appearance}->>'eyeColor' IN ('brown', 'hazel', 'green', 'blue', 'gray', 'violet')
    AND ${t.appearance}->>'hairStyle' IN ('short', 'sidePart', 'spiky', 'bob', 'long', 'curly', 'ponytail', 'braid')
    AND ${t.appearance}->>'hairColor' IN ('black', 'darkBrown', 'brown', 'auburn', 'blonde', 'silver', 'blue', 'pink')
    AND ${t.appearance}->>'headwear' IN ('none', 'strawHat', 'beret', 'bonnet', 'beanie', 'flowerCrown')
    AND ${t.appearance}->>'glasses' IN ('none', 'round', 'square', 'thin')
    AND ${t.appearance}->>'topStyle' IN ('workShirt', 'blouse', 'tunic', 'overalls', 'vest', 'sweater')
    AND ${t.appearance}->>'topColor' IN ('cream', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'purple', 'rose')
    AND ${t.appearance}->>'bottomStyle' IN ('trousers', 'shorts', 'skirt')
    AND ${t.appearance}->>'bottomColor' IN ('cream', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'purple', 'rose')
    AND ${t.appearance}->>'shoeStyle' IN ('boots', 'shoes', 'sandals', 'sneakers')
    AND ${t.appearance}->>'shoeColor' IN ('brown', 'black', 'cream', 'red', 'green', 'blue')
  `),
]);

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

/**
 * ประวัติการใช้ Stamina (#75 · เกณฑ์ Q4 "ใช้ Stamina ≥ 50 ใน 24 ชม." · ตลาด/ประมูลใช้เกณฑ์เดียวกัน)
 * 1 แถว = 1 ครั้งที่หักสำเร็จ (ใคร · ทำอะไร · เท่าไร · เมื่อไร) เขียนใน Tx เดียวกับการหัก Stamina
 * `created_at` = เวลาของ server ตอนหัก (ตัวเดียวกับ `players.stamina_at`) — ไม่ใช้ `now()` ของ DB เพื่อให้เทสคุมเวลาได้
 * ไม่เก็บแถวที่ไม่พอ/ถูกปฏิเสธ · งานที่ค่าแรง 0 เขียนเฉพาะที่ได้แต้มงานผลิต (ปลูก/เก็บเกี่ยว)
 */
export const staminaEvents = pgTable("stamina_events", {
  id: serial("id").primaryKey(),
  playerId: integer("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  /** ชื่อ Action ตาม `BALANCE.stamina.cost` (till · water · swat · chop · mine · stealCast) หรือ `BALANCE.antiAlt.productivePoints` (plant · harvest) */
  action: text("action").notNull(),
  /** Stamina ที่หักจริง (ปลูก/เก็บเกี่ยว = 0) */
  amount: doublePrecision("amount").notNull(),
  /** แต้มงานผลิตที่นับเข้าเกณฑ์ Q4 — ตัดสินตอนบันทึก (รดช่องที่ยังเปียก/ร่ายขโมย/หวด = 0) */
  points: doublePrecision("points").notNull().default(0),
  createdAt: tstz("created_at").notNull().defaultNow(),
}, (t) => [
  index("stamina_events_player_time_idx").on(t.playerId, t.createdAt),
  check("stamina_events_amount_pos", sql`${t.amount} >= 0 and ${t.points} >= 0 and ${t.amount} + ${t.points} > 0`),
]);

/**
 * บัญชี Google (#37 · มติ docs/tech/19 ข้อ 0.4–0.5) — แยกจากตัวละคร เพราะลบตัวละครแล้วบัญชียังอยู่ (นับเวลารอลบซ้ำ)
 * เก็บแค่ `google_sub` (รหัสถาวรของบัญชี Google) — **ไม่เก็บอีเมล/ชื่อจริง** (ไม่ได้ใช้)
 * 1 บัญชี = 1 ตัวละคร: `player_id` unique
 */
export const accounts = pgTable("accounts", {
  id: serial("id").primaryKey(),
  googleSub: text("google_sub").notNull().unique(),
  playerId: integer("player_id").unique().references(() => players.id, { onDelete: "set null" }),
  /** ลบตัวละครครั้งล่าสุด — ใช้นับเวลารอก่อนลบซ้ำ */
  lastCharacterDeletedAt: tstz("last_character_deleted_at"),
  createdAt: tstz("created_at").notNull().defaultNow(),
  lastLoginAt: tstz("last_login_at"),
});

/** session ล็อกอิน — เก็บแค่ hash (sha256) ของ token · token จริงอยู่ใน cookie/ฝั่ง client เท่านั้น */
export const sessions = pgTable("sessions", {
  id: serial("id").primaryKey(),
  tokenHash: text("token_hash").notNull().unique(),
  accountId: integer("account_id").notNull().references(() => accounts.id, { onDelete: "cascade" }),
  createdAt: tstz("created_at").notNull().defaultNow(),
  expiresAt: tstz("expires_at").notNull(),
  revokedAt: tstz("revoked_at"),
}, (t) => [index("sessions_account_idx").on(t.accountId)]);

/** ตัวละครที่ถูกลบ — เหลือแค่ชื่อ (ไว้ทำ Hall of Fame `F4` หลัง MVP) ของอย่างอื่นลบหมดตาม cascade */
export const characterArchive = pgTable("character_archive", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").notNull().references(() => accounts.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  createdAt: tstz("created_at").notNull(),
  deletedAt: tstz("deleted_at").notNull(),
});
