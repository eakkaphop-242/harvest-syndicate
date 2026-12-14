import { BALANCE } from "./balance-config.js";
import type { FertilizerKind } from "./items.js";

/**
 * กติกาใส่ปุ๋ย + ทำปุ๋ยหมัก (#79 · มติ docs/core/14 ข้อ 1.1 แถว ปุ๋ย 3 สูตร) — ฟังก์ชันล้วน
 * ผลของปุ๋ยอยู่ที่อื่น: เวลาโต → `crop-growth.ts` · ดาว → `crop-harvest.ts`
 */
export interface FertilizeCheck { ok: boolean; code?: "NOT_TILLED" | "ALREADY_FERTILIZED" | "ALREADY_PLANTED" }

/** ใส่ปุ๋ยช่องนี้ได้ไหม: ดินพรวนแล้ว · 1 สูตรต่อช่องต่อรอบปลูก (สูตรไหนก็ตาม) · ก่อนหว่านเท่านั้น */
export function canFertilize(tile: { tilled: boolean; fertilizer?: FertilizerKind; plantedAtMs?: number }, _f: FertilizerKind): FertilizeCheck {
  if (!tile.tilled) return { ok: false, code: "NOT_TILLED" };
  if (tile.fertilizer) return { ok: false, code: "ALREADY_FERTILIZED" };
  if (tile.plantedAtMs != null) return { ok: false, code: "ALREADY_PLANTED" };
  return { ok: true };
}

/** ผักเน่าเท่านี้ทำปุ๋ยหมักได้กี่ถุง (เศษไม่นับ) */
export const compostFromRotten = (rottenCount: number, perBag: number = BALANCE.crops.fertilizer.compost.rottenPerBag): number =>
  Math.max(0, Math.floor(rottenCount / perBag));
