import { sql } from "drizzle-orm";
import { pgTable, serial, text, integer, smallint, boolean, doublePrecision, bigint, index, uniqueIndex, check } from "drizzle-orm/pg-core";
import { players, tstz } from "./core.js";

/**
 * ตารางของ Demo (มติ docs/tech/19 ข้อ 0.2 + 0.8 · โครงจาก docs/tech/26 หัวข้อ 3)
 * ใส่แค่ "โครง" — ตัวเลขเกม (เวลาโต, ราคา, เพดานขโมย) อยู่ใน BALANCE ไม่อยู่ใน DB
 * สิ่งที่เปลี่ยนตามเวลาเก็บเป็น "วัน/เวลาอ้างอิง" แล้วคำนวณตอนอ่าน (lazy) ไม่ tick
 */

/** 1 แถว = 1 ช่องดินในฟาร์มของผู้เล่น (แถวเกิดเมื่อพรวนครั้งแรก) */
export const farmTiles = pgTable("farm_tiles", {
  id: serial("id").primaryKey(),
  ownerId: integer("owner_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  tx: smallint("tx").notNull(),
  ty: smallint("ty").notNull(),
  /** id พืชจากแคตตาล็อกใน src/shared (null = ดินว่าง/พรวนแล้ว) */
  cropId: text("crop_id"),
  /** วันโลก (worldDay) ที่หว่าน */
  plantedDay: integer("planted_day"),
  /** จำนวนวันที่โตแล้ว ณ `last_eval_day` (lazy) */
  growthDays: integer("growth_days").notNull().default(0),
  lastWateredDay: integer("last_watered_day"),
  /** วันที่คำนวณการโตล่าสุด — อ่านครั้งถัดไปคำนวณต่อจากนี้ */
  lastEvalDay: integer("last_eval_day"),
  /** รดน้ำครบทุกวันตั้งแต่หว่าน (เงื่อนไขโอกาสดาว) */
  wateredEveryDay: boolean("watered_every_day").notNull().default(true),
  /** ปุ๋ยรอบปลูกนี้ (1 สูตร/ช่อง/รอบ — BALANCE.crops.fertilizer) */
  fertilizer: text("fertilizer").$type<"compost" | "manure" | "fishEmulsion">(),
  /** จำนวนครั้งที่เก็บแล้ว (พืชเก็บซ้ำ) */
  harvestCount: smallint("harvest_count").notNull().default(0),
  updatedAt: tstz("updated_at").notNull().defaultNow(),
}, (t) => [uniqueIndex("farm_tiles_owner_xy_uq").on(t.ownerId, t.tx, t.ty)]);

export type Container = "backpack" | "storageBox" | "silo" | "barn" | "fridge" | "shippingBin";

/**
 * ของที่ผู้เล่นถือ 1 แถว = 1 กอง (คนละดาว/เน่า = คนละแถว)
 * ความสด (lazy): อายุสะสม `aged_seconds` ณ `aged_at` แล้วนับต่อด้วยอัตราของที่เก็บปัจจุบัน
 * (BALANCE.spoilage.rateMultiplier) — ย้ายที่เก็บ = อัปเดต aged_seconds/aged_at ก่อนย้าย
 */
export const inventoryItems = pgTable("inventory_items", {
  id: serial("id").primaryKey(),
  playerId: integer("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  container: text("container").$type<Container>().notNull(),
  /** ช่องในกระเป๋า (null = ที่เก็บนับเป็นชิ้น เช่น Silo/ตู้เย็น/Bin) */
  slot: smallint("slot"),
  itemId: text("item_id").notNull(),
  qty: integer("qty").notNull(),
  /** 1–5 (null = ของที่ไม่มีดาว เช่น เมล็ด/เครื่องมือ) */
  star: smallint("star"),
  rotten: boolean("rotten").notNull().default(false),
  agedSeconds: doublePrecision("aged_seconds").notNull().default(0),
  agedAt: tstz("aged_at").notNull().defaultNow(),
  /** เข้าที่เก็บปัจจุบันเมื่อไร (Shipping Bin ต้องค้างครบ BALANCE.shippingBin.minDwellGameDays) — ย้ายที่เก็บต้องอัปเดต */
  movedAt: tstz("moved_at").notNull().defaultNow(),
  createdAt: tstz("created_at").notNull().defaultNow(),
}, (t) => [
  index("inventory_player_container_idx").on(t.playerId, t.container),
  uniqueIndex("inventory_slot_uq").on(t.playerId, t.container, t.slot),
  check("inventory_qty_pos", sql`${t.qty} > 0`),
  check("inventory_star_range", sql`${t.star} is null or ${t.star} between 1 and 5`),
  check("inventory_container", sql`${t.container} in ('backpack','storageBox','silo','barn','fridge','shippingBin')`),
]);

/** ราคาตลาด NPC แบบอุปทานฟื้นด้วยสูตรปิด (docs/game-design/17 §C) — คำนวณตอนอ่าน */
export const marketItems = pgTable("market_items", {
  itemId: text("item_id").primaryKey(),
  /** อุปทานสะสม ณ `updated_at` */
  supplyS: doublePrecision("supply_s").notNull().default(0),
  updatedAt: tstz("updated_at").notNull().defaultNow(),
});

/** ประวัติขโมย — ใช้นับเพดานความเสียหายต่อฟาร์มต่อช่วง (BALANCE.theft.farmDamageCap*) */
export const theftEvents = pgTable("theft_events", {
  id: serial("id").primaryKey(),
  thiefId: integer("thief_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  victimId: integer("victim_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  target: text("target").$type<"crop" | "shippingBin">().notNull(),
  outcome: text("outcome").$type<"success" | "interrupted" | "outOfRange" | "blocked">().notNull(),
  itemId: text("item_id"),
  qty: integer("qty").notNull().default(0),
  /** มูลค่าที่เสีย (ใช้รวมเทียบเพดาน) */
  value: bigint("value", { mode: "number" }).notNull().default(0),
  createdAt: tstz("created_at").notNull().defaultNow(),
}, (t) => [
  index("theft_victim_time_idx").on(t.victimId, t.createdAt),
  check("theft_qty_nonneg", sql`${t.qty} >= 0 and ${t.value} >= 0`),
]);

/**
 * บิล 24 ชม. (Upkeep/ภาษี/ค่าไฟตู้เย็น ฯลฯ) — โมดูลที่เก็บเงินออกบิลผ่าน `issueBill()` (modules/market/billing.ts)
 * job `market.billing` ทุกตัดรอบ 04:00: Auto-Pay → ค่าปรับหลังผ่อนผัน → ยึดทรัพย์ (กติกาจาก #80)
 */
export const bills = pgTable("bills", {
  id: serial("id").primaryKey(),
  playerId: integer("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  /** ประเภท เช่น "upkeep", "tax", "fridge.electricity" */
  kind: text("kind").notNull(),
  amount: bigint("amount", { mode: "number" }).notNull(),
  issuedAt: tstz("issued_at").notNull(),
  /** ค่าปรับสะสม ณ รอบล่าสุด */
  lateFee: bigint("late_fee", { mode: "number" }).notNull().default(0),
  /** ยอดที่ยึดไปแล้ว (หักจากยอดค้าง) */
  seized: bigint("seized", { mode: "number" }).notNull().default(0),
  paidAt: tstz("paid_at"),
  /** กันออกบิลซ้ำ เช่น `fridge.electricity:<period>:<player>` */
  idempotencyKey: text("idempotency_key").notNull(),
}, (t) => [
  uniqueIndex("bills_idempotency_key_uq").on(t.idempotencyKey),
  index("bills_unpaid_idx").on(t.playerId).where(sql`${t.paidAt} is null`),
  check("bills_amount_nonneg", sql`${t.amount} >= 0 and ${t.lateFee} >= 0 and ${t.seized} >= 0`),
]);
