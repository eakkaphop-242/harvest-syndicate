import { BALANCE } from "./balance-config.js";
import type { CropSlot, FertilizerKind, Season } from "./items.js";

/**
 * เก็บเกี่ยว: จำนวนผล + ดาวคุณภาพ + ราคาขาย (#52) — ฟังก์ชันล้วน ไม่แตะ DB/Colyseus ใช้ร่วม server/client
 * ตัวเลขทั้งหมดมาจาก `BALANCE.crops` (มติ: docs/core/14 ข้อ 1.1 แถว ผลผลิต / คุณภาพ / รดน้ำ · #121 ข้อ ก)
 * สิ่งที่ยังไม่เคาะ (เลเวลสูงสุดของทักษะปลูก E1) ไม่อยู่ที่นี่ — ผู้เรียกส่ง "ความคืบหน้าทักษะ" 0..1 เข้ามา
 */

/** ดาวคุณภาพ 1★–5★ (แทน normal/silver/gold เดิม — มติ #69 + #71) */
export type Star = 1 | 2 | 3 | 4 | 5;
/** ดาวของแต่ละผล (ยาว = จำนวนผล) — สุ่มดาวทีละผล จึงไม่ใช่ `{ count, star }` ก้อนเดียว */
export interface HarvestRoll { stars: Star[] }
/** ปุ๋ยที่ใส่ในแปลง — `"none"` = ไม่ใส่ (ปุ๋ยหมักไม่เปลี่ยนดาว จึงนับเท่า `"none"`) */
export type HarvestFertilizer = FertilizerKind | "none";

const clamp01 = (x: number) => (Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0);
/** ปัดลงแบบกันทศนิยมลอยตัว (เช่น 120 × 1.15 = 137.99999999999997 ต้องได้ 138) */
const floorSafe = (x: number) => Math.floor(Math.round(x * 1e6) / 1e6);

/**
 * โอกาสแต่ละดาวของ "ดาวพื้นฐานต้น" (ผลรวม = 1)
 * - รดไม่ครบตลอดช่วงโต = 1★ 100% (ปุ๋ย/ทักษะไม่มีผล)
 * - รดครบ: ตารางปุ๋ยคอก/ปุ๋ยปลา **แทน** `qualityChanceWatered` · ปุ๋ยหมัก/ไม่ใส่ = `qualityChanceWatered`
 * - ทักษะปลูก (`skillProgress` = เลเวล ÷ เลเวลสูงสุด, 0..1): โบนัสที่ทักษะเต็มคูณตามสัดส่วน
 *   2★ + `skillStarBonusAtMax.star2` ดึงจาก 1★ · 5★ + `skillStarBonusAtMax.star5` ดึงจาก 1★ ก่อน
 *   ถ้าดาว ≥3★ รวมชนเพดาน `highStarChanceCap` แล้ว ส่วนที่เกินดึงจาก 3★ แทน (เพดานคงเดิม)
 */
export function starChances(wateredWholeTime: boolean, fertilizer: HarvestFertilizer, skillProgress: number): Record<Star, number> {
  if (!wateredWholeTime) return { 1: 1, 2: 0, 3: 0, 4: 0, 5: 0 };
  const { qualityChanceWatered, skillStarBonusAtMax, fertilizer: fert } = BALANCE.crops;
  const table =
    fertilizer === "manure" ? fert.manure.chanceWatered
    : fertilizer === "fishEmulsion" ? fert.fishEmulsion.chanceWatered
    : qualityChanceWatered;
  const star3 = table.star3;
  const star4 = table.star4;
  const star5 = "star5" in table ? table.star5 : 0;

  const k = clamp01(skillProgress);
  const bonus2 = skillStarBonusAtMax.star2 * k;
  const bonus5 = skillStarBonusAtMax.star5 * k;
  const high = star3 + star4 + star5;
  const room = Math.max(0, fert.highStarChanceCap - high); // 5★ ที่ยังบวกได้โดยไม่เกินเพดาน
  const from1 = Math.min(bonus5, room);
  const from3 = bonus5 - from1;
  return { 1: Math.max(0, 1 - high - bonus2 - from1), 2: bonus2, 3: star3 - from3, 4: star4, 5: star5 + bonus5 };
}

/** สุ่ม 1 ดาวจากตาราง · rng ต่ำ = โชคดี (ไล่จาก 5★ ลงมา · rng 0 ได้ดาวสูงสุดที่โอกาส > 0) */
function rollStar(chances: Record<Star, number>, rng: () => number): Star {
  const r = rng();
  let acc = 0;
  for (const s of [5, 4, 3, 2] as const) {
    acc += chances[s];
    if (r < acc) return s;
  }
  return 1;
}

/**
 * เก็บเกี่ยว 1 ต้น → ดาวของทุกผล
 * - จำนวนผล: พืชเก็บครั้งเดียว 1 ผล + โอกาส `extraYieldChance` ได้เพิ่ม 1 (สุ่มครั้งเดียว) · พืชเก็บซ้ำ (regrow) ได้ `yieldPerHarvest` ผล ไม่มีโอกาสเพิ่ม
 * - ดาว: ต้นมีดาวพื้นฐาน (สุ่มครั้งเดียวตาม `starChances`) · ทุกผลมี `fruitMatchBaseStarChance` ได้ดาวเท่าดาวพื้นฐาน ที่เหลือสุ่มอิสระตามตารางเดียวกัน
 *   (ค่าแจกแจงดาวต่อผลเท่าตาราง ราคาเฉลี่ยไม่เปลี่ยน) · พืชเก็บซ้ำเรียกใหม่ทุกรอบเก็บ = สุ่มดาวพื้นฐานใหม่
 * - รดไม่ครบ = 1★ ทุกผล (ไม่สุ่มดาว)
 * - ลำดับเรียก rng: [โอกาสได้เพิ่ม (ไม่ใช่ regrow)] → [ดาวพื้นฐาน (เฉพาะรดครบ)] → ต่อผล: [ตรงดาวพื้นฐานไหม] (+ [ดาวอิสระ] ถ้าไม่ตรง)
 * - `rng` ฉีดเข้ามา (ค่าใน [0,1)) เพื่อเทสแบบ deterministic · `skillProgress` นอกช่วง 0..1 ถูกจำกัดช่วง
 */
export function rollHarvest(slot: CropSlot, wateredWholeTime: boolean, fertilizer: HarvestFertilizer, skillProgress: number, rng: () => number): HarvestRoll {
  const s = BALANCE.crops.slots[slot];
  const count = "yieldPerHarvest" in s ? s.yieldPerHarvest : 1 + (rng() < BALANCE.crops.extraYieldChance ? 1 : 0);
  if (!wateredWholeTime) return { stars: Array.from({ length: count }, () => 1 as Star) };

  const chances = starChances(true, fertilizer, skillProgress);
  const base = rollStar(chances, rng);
  const match = BALANCE.crops.fruitMatchBaseStarChance;
  return { stars: Array.from({ length: count }, () => (rng() < match ? base : rollStar(chances, rng))) };
}

/**
 * ราคาขายต่อ 1 ผล = `slots[slot].sellPrice` × `starPriceMultiplier[star-1]` × (ฤดูหนาว: `winterSellMultiplier`) ปัดลงครั้งเดียวตอนท้าย
 * `star` = ดาวหลังลดจากความสดแล้ว (ใช้ดาวนั้นตรง ๆ ไม่คูณตัวคูณความสดซ้ำ) · ผักเน่าขายไม่ได้ → ผู้เรียกกันก่อน (#53)
 */
export function sellPrice(slot: CropSlot, star: Star, season: Season): number {
  const { slots, starPriceMultiplier, winterSellMultiplier } = BALANCE.crops;
  return floorSafe(slots[slot].sellPrice * starPriceMultiplier[star - 1]! * (season === "winter" ? winterSellMultiplier : 1));
}
