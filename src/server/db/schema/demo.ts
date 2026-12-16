import { sql } from "drizzle-orm";
import { pgTable, serial, text, integer, smallint, boolean, doublePrecision, bigint, jsonb, primaryKey, index, uniqueIndex, check } from "drizzle-orm/pg-core";
import { players, tstz } from "./core.js";

/**
 * ตารางของ Demo (มติ docs/tech/19 ข้อ 0.2 + 0.8 · โครงจาก docs/tech/26 หัวข้อ 3)
 * ใส่แค่ "โครง" — ตัวเลขเกม (เวลาโต, ราคา, เพดานขโมย) อยู่ใน BALANCE ไม่อยู่ใน DB
 * สิ่งที่เปลี่ยนตามเวลาเก็บเป็น "วัน/เวลาอ้างอิง" แล้วคำนวณตอนอ่าน (lazy) ไม่ tick
 */

/**
 * แปลงที่ดินในแมปฟาร์ม (object `type = plot` ในเลเยอร์ `Zones` ของ .tmj) → เจ้าของ
 * 1 แปลงมีเจ้าของได้คนเดียว · การแจกแปลงจริงอยู่ใน #78 (ชุดเริ่มต้น) — ตอนนี้มีแค่ `assignPlot` (modules/farm)
 */
export const farmPlots = pgTable("farm_plots", {
  /** ชื่อแมป (= ชื่อไฟล์ .tmj) */
  zone: text("zone").notNull(),
  /** ชื่อ object plot ในแมป (เช่น "1") */
  plot: text("plot").notNull(),
  ownerId: integer("owner_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  /** ระดับการเปิดที่ดิน B6 (1–6 · ติดตัวข้ามรอบ 36 วัน) */
  landLevel: smallint("land_level").notNull().default(1),
  assignedAt: tstz("assigned_at").notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.zone, t.plot] }), index("farm_plots_owner_idx").on(t.ownerId)]);

/**
 * 1 แถว = 1 ช่องดินที่พรวนแล้ว (แถวเกิดเมื่อพรวน) — ตำแหน่งเป็นช่องในแมป (zone, tx, ty)
 * การโตคำนวณตอนอ่าน (lazy) จาก `planted_at`/`last_harvest_at` + ช่วงดินชุ่ม (การรดน้ำ + ฝนจาก weather_days) ตามสัญญา #51
 */
export const farmTiles = pgTable("farm_tiles", {
  id: serial("id").primaryKey(),
  zone: text("zone").notNull(),
  tx: smallint("tx").notNull(),
  ty: smallint("ty").notNull(),
  /** คนพรวน (= เจ้าของแปลงตอนพรวน) */
  ownerId: integer("owner_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  /** id ผลผลิต `crop.<season>.<slot>` (src/shared/items.ts) — null = ดินพรวนแล้วแต่ว่าง */
  cropId: text("crop_id"),
  plantedAt: tstz("planted_at"),
  /** เก็บล่าสุด (พืชเก็บซ้ำ — รอบโตถัดไปนับจากนี้) */
  lastHarvestAt: tstz("last_harvest_at"),
  /** เวลาที่รดน้ำ (ms) — สร้างช่วงดินชุ่มตอนอ่าน · ตัดของเก่าที่หมดผลแล้วตอนหว่านใหม่ */
  waterings: jsonb("waterings").$type<number[]>().notNull().default([]),
  /** ปุ๋ยรอบปลูกนี้ (1 สูตร/ช่อง/รอบ — BALANCE.crops.fertilizer) */
  fertilizer: text("fertilizer").$type<"compost" | "manure" | "fishEmulsion">(),
  /** จำนวนครั้งที่เก็บแล้ว (พืชเก็บซ้ำ) */
  harvestCount: smallint("harvest_count").notNull().default(0),
  updatedAt: tstz("updated_at").notNull().defaultNow(),
}, (t) => [uniqueIndex("farm_tiles_zone_xy_uq").on(t.zone, t.tx, t.ty), index("farm_tiles_owner_idx").on(t.ownerId)]);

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
  /** ค่าเดียวกับ `TheftOutcome` (src/shared/protocol.ts) */
  outcome: text("outcome").$type<"success" | "cancelled" | "outOfRange" | "interrupted" | "blocked" | "backpackFull">().notNull(),
  itemId: text("item_id"),
  qty: integer("qty").notNull().default(0),
  /** ดาวสูงสุดของผักที่ได้ไป (null = ไม่มีดาว) — ของหล่นตอนโดนหวดต้องไม่เกินดาวนี้ (#83 ส่วน 2) */
  star: smallint("star"),
  /** มูลค่าที่เสีย (ใช้รวมเทียบเพดาน) */
  value: bigint("value", { mode: "number" }).notNull().default(0),
  /** เจ้าของหวดจนของหล่นคืนไปแล้วกี่ชิ้น (#83 ส่วน 2) — ของที่ยังหล่นได้ = qty − recovered_qty */
  recoveredQty: integer("recovered_qty").notNull().default(0),
  createdAt: tstz("created_at").notNull().defaultNow(),
}, (t) => [
  index("theft_victim_time_idx").on(t.victimId, t.createdAt),
  index("theft_thief_victim_idx").on(t.thiefId, t.victimId),
  check("theft_qty_nonneg", sql`${t.qty} >= 0 and ${t.value} >= 0`),
  check("theft_recovered_range", sql`${t.recoveredQty} >= 0 and ${t.recoveredQty} <= ${t.qty}`),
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

/**
 * ของที่ตกอยู่บนพื้น (#83 ส่วน 2: โจรโดนหวดจนของหล่น) — 1 แถว = 1 กอง ที่ช่อง (zone, tx, ty)
 * `reserved_for` เก็บได้คนเดียวถึง `reserved_until` (เจ้าของฟาร์ม · BALANCE.theft.dropOwnerOnlyPickupSeconds) แล้วใครก็เก็บได้
 * ไม่เก็บว่าใครทำหล่น · ของบนพื้นยังไม่หายเอง (เวลาหายยังไม่เคาะ)
 * ความสด: อายุสะสม `aged_seconds` ณ `aged_at` (บนพื้นนับอัตราเท่ากระเป๋า จนกว่าจะเคาะ)
 */
export const groundItems = pgTable("ground_items", {
  id: serial("id").primaryKey(),
  zone: text("zone").notNull(),
  tx: smallint("tx").notNull(),
  ty: smallint("ty").notNull(),
  /** ชั้นที่ของวางอยู่ (0 = ล่าง/ใต้สะพาน · 1 = ลานบน/บนสะพาน) */
  level: smallint("level").notNull().default(0),
  itemId: text("item_id").notNull(),
  qty: integer("qty").notNull(),
  star: smallint("star"),
  rotten: boolean("rotten").notNull().default(false),
  agedSeconds: doublePrecision("aged_seconds").notNull().default(0),
  agedAt: tstz("aged_at").notNull().defaultNow(),
  reservedFor: integer("reserved_for").references(() => players.id, { onDelete: "set null" }),
  reservedUntil: tstz("reserved_until"),
  createdAt: tstz("created_at").notNull().defaultNow(),
}, (t) => [
  index("ground_zone_xy_idx").on(t.zone, t.tx, t.ty),
  check("ground_qty_pos", sql`${t.qty} > 0`),
]);
