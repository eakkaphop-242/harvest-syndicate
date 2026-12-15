import { BALANCE } from "./balance-config.js";
import type { Star } from "./crop-harvest.js";
import { baseSellPrice, parseCropItem, parseFertilizerItem, parseFishItem } from "./items.js";
import { freshStage } from "./spoilage.js";

/**
 * กระเป๋า + กอง + ความจุคลัง (#77 · มติ docs/core/14 ข้อ 1.1 แถว กระเป๋า & คลัง · docs/game-design/15) — ฟังก์ชันล้วน ไม่แตะ DB
 * ตัวเลขมาจาก `BALANCE.storage` / `BALANCE.spoilage`
 */

/** 1 กองในกระเป๋า · `star` = null สำหรับของไม่มีดาว (เมล็ด/ปุ๋ย/เครื่องมือ) · `agedHours` = อายุของชิ้นที่เก่าที่สุดในกอง */
export interface Stack { itemId: string; star: Star | null; rotten: boolean; count: number; agedHours: number }

const { backpack } = BALANCE.storage;

/** จำนวนช่องตามขั้นกระเป๋า (ขั้น 0 = ยังไม่อัปเกรด) · เกินขั้นสูงสุด = เท่าขั้นสูงสุด */
export function backpackSlots(level: number): number {
  const lv = Math.min(Math.max(0, Math.floor(level)), backpack.upgradePrices.length);
  return backpack.startSlots + lv * backpack.slotsPerUpgrade;
}

/** ราคาอัปเกรดจากขั้นนี้ไปขั้นถัดไป · null = ตันแล้ว */
export const upgradePrice = (level: number): number | null => backpack.upgradePrices[level] ?? null;

/**
 * ความจุ Silo/Barn เป็นชิ้น · จำนวนขั้นสูงสุดยังไม่เคาะ → ผู้เรียกส่ง `maxUpgrades`
 * ไม่ส่ง = 0 = Demo ล็อกที่ความจุเริ่มต้น (มติ 2026-12-11)
 */
export function storeCapacity(kind: "silo" | "barn", upgrades = 0, maxUpgrades = 0): number {
  const s = BALANCE.storage[kind];
  return s.startItems + Math.min(Math.max(0, Math.floor(upgrades)), maxUpgrades) * s.itemsPerUpgrade;
}

/** ที่เก็บที่เปิดใช้แล้ว (#202) — กล่องเก็บของยังไม่เคาะความจุ จึงยังไม่อยู่ในนี้ */
export const STORE_IDS = ["silo", "barn", "fridge", "shippingBin"] as const;
export type StoreId = (typeof STORE_IDS)[number];

/** ความจุเป็นชิ้น · ตู้เย็นยังไม่มีที่ซื้ออัปเกรด = ความจุเริ่มต้น · Shipping Bin ไม่จำกัด (ของขายออกทุกตัดรอบอยู่แล้ว) */
export const storeLimit = (kind: StoreId): number =>
  kind === "shippingBin" ? Infinity : kind === "fridge" ? BALANCE.spoilage.fridge.startItems : storeCapacity(kind);

/**
 * ที่เก็บนี้รับของชิ้นนี้ไหม (docs/game-design/15 ข้อ 1):
 * Silo = ผลผลิตดิบ + เมล็ด · Barn = ปุ๋ย/เครื่องมือ/วัสดุ · ตู้เย็น = ผัก · Shipping Bin = ของที่ขายได้และยังไม่เน่า
 */
export function storeAccepts(kind: StoreId, itemId: string, rotten: boolean): boolean {
  const farm = parseCropItem(itemId);
  switch (kind) {
    case "silo": return farm != null;
    case "barn": return parseFertilizerItem(itemId) != null || itemId.startsWith("tool.");
    case "fridge": return farm?.kind === "crop";
    case "shippingBin": return !rotten && (parseFishItem(itemId) || baseSellPrice(itemId) != null);
  }
}

/** 1 ช่องใส่ได้กี่ชิ้น: ผัก · เครื่องมือ (กองไม่ได้) · อย่างอื่น */
export function stackLimit(itemId: string): number {
  if (parseCropItem(itemId)?.kind === "crop") return backpack.stackSize;
  return itemId.startsWith("tool.") ? backpack.toolStackSize : backpack.nonCropStackSize;
}

/**
 * รวมกองกันได้ไหม: ชนิด + ดาว + ขั้นความสดตรงกัน
 * เทียบขั้นความสดด้วย ไม่งั้นผักที่เพิ่งเก็บไปรวมกับกองที่ลดดาว/เน่าแล้ว จะเสียตามทันที
 */
export const canStack = (a: Stack, b: Stack) => a.itemId === b.itemId && a.star === b.star && freshStage(a) === freshStage(b);

/** รวม 2 กองที่ `canStack` แล้ว: ทั้งกองใช้อายุของชิ้นที่เก่าที่สุด */
export const mergeStacks = (a: Stack, b: Stack): Stack =>
  ({ ...a, count: a.count + b.count, agedHours: Math.max(a.agedHours, b.agedHours), rotten: a.rotten || b.rotten });

/**
 * ใส่ของเข้ากระเป๋า: เติมกองเดิมที่รวมได้ก่อน (ช่องเลขน้อยก่อน) แล้วค่อยเปิดช่องว่าง
 * รวมกอง = ทั้งกองใช้อายุของชิ้นที่เก่าที่สุด · ใส่ไม่หมด = ส่วนที่เหลืออยู่ใน `overflow` · ไม่แก้ `slots` เดิม
 */
export function addToBackpack(slots: readonly (Stack | null)[], s: Stack, level: number): { slots: (Stack | null)[]; overflow: Stack | null } {
  const open = backpackSlots(level), max = stackLimit(s.itemId);
  const next = Array.from({ length: Math.max(open, slots.length) }, (_, i) => (slots[i] ? { ...slots[i]! } : null));
  let left = s.count;
  for (let i = 0; i < next.length && left > 0; i++) {
    const x = next[i];
    if (!x || x.count >= max || !canStack(x, s)) continue;
    const n = Math.min(left, max - x.count);
    next[i] = mergeStacks(x, { ...s, count: n });
    left -= n;
  }
  for (let i = 0; i < open && left > 0; i++) {
    if (next[i]) continue;
    const n = Math.min(left, max);
    next[i] = { ...s, count: n };
    left -= n;
  }
  return { slots: next, overflow: left > 0 ? { ...s, count: left } : null };
}
