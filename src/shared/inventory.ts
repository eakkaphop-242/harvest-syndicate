import { BALANCE } from "./balance-config.js";
import type { Star } from "./crop-harvest.js";
import { parseCropItem } from "./items.js";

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

/** 1 ช่องใส่ได้กี่ชิ้น: ผัก · เครื่องมือ (กองไม่ได้) · อย่างอื่น */
export function stackLimit(itemId: string): number {
  if (parseCropItem(itemId)?.kind === "crop") return backpack.stackSize;
  return itemId.startsWith("tool.") ? backpack.toolStackSize : backpack.nonCropStackSize;
}

/** ขั้นความสดของกอง: 0 สด · 1 ลดดาวแล้ว · 2 เน่า (เฉพาะผัก — ของอื่นไม่เน่า) */
function freshStage(s: Stack): 0 | 1 | 2 {
  if (s.rotten) return 2;
  if (parseCropItem(s.itemId)?.kind !== "crop") return 0;
  const { rotRealHours, dropQualityRealHours } = BALANCE.spoilage;
  return s.agedHours >= rotRealHours ? 2 : s.agedHours >= dropQualityRealHours ? 1 : 0;
}

/** กองนี้เน่าแล้วไหม (ติดป้ายเน่า หรือผักที่อายุครบเวลาเน่า) */
export const isRotten = (s: Stack) => freshStage(s) === 2;

/**
 * รวมกองกันได้ไหม: ชนิด + ดาว + ขั้นความสดตรงกัน
 * เทียบขั้นความสดด้วย ไม่งั้นผักที่เพิ่งเก็บไปรวมกับกองที่ลดดาว/เน่าแล้ว จะเสียตามทันที
 */
export const canStack = (a: Stack, b: Stack) => a.itemId === b.itemId && a.star === b.star && freshStage(a) === freshStage(b);

/**
 * ใส่ของเข้ากระเป๋า: เติมกองเดิมที่รวมได้ก่อน (ช่องเลขน้อยก่อน) แล้วค่อยเปิดช่องว่าง
 * รวมกอง = ทั้งกองใช้อายุของชิ้นที่เก่าที่สุด · ใส่ไม่หมด = ส่วนที่เหลืออยู่ใน `overflow` · ไม่แก้ `slots` เดิม
 */
export function addToBackpack(slots: readonly (Stack | null)[], s: Stack, level: number): { slots: (Stack | null)[]; overflow: Stack | null } {
  const open = backpackSlots(level), max = stackLimit(s.itemId);
  const next = Array.from({ length: Math.max(open, slots.length) }, (_, i) => (slots[i] ? { ...slots[i]! } : null));
  let left = s.count;
  for (const x of next) {
    if (left <= 0) break;
    if (!x || x.count >= max || !canStack(x, s)) continue;
    const n = Math.min(left, max - x.count);
    x.count += n;
    x.agedHours = Math.max(x.agedHours, s.agedHours);
    x.rotten ||= s.rotten;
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
