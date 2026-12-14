import type { PlotInput, PlotState, WetInterval } from "../../../shared/crop-growth.js";
import type { HarvestRoll, Star } from "../../../shared/crop-harvest.js";
import type { CropSlot, FertilizerKind } from "../../../shared/items.js";
import type { FertilizeCheck } from "../../../shared/fertilizer.js";
import type { Stack } from "../../../shared/inventory.js";
import type { SpendResult, StaminaAction, StaminaOpts, StaminaState } from "../../../shared/stamina.js";

export type { SpendResult, StaminaAction, StaminaOpts, StaminaState };

export type { HarvestRoll, Star };
export type { Stack };
export type { PlotInput, PlotState, WetInterval };

/**
 * กติกาทำฟาร์มที่ฝั่ง server เรียก = ฟังก์ชันล้วนใน `src/shared/` (stamina · crop-growth · crop-harvest · inventory · fertilizer)
 * ฝั่ง server แค่ "ลงมือ" ตามผล · ตัวจริงประกอบใน `farm/index.ts` · เทส/สคริปต์ที่อยากได้ผลคงที่ใช้ `stand-in-rules.ts`
 */
export interface FarmRules {
  /** #75 (`opts.regenBlocked` = หิวหมด — B5 ยังไม่มี ฝั่ง server ยังไม่ส่ง) */
  spend(s: StaminaState, action: StaminaAction, nowMs: number, opts?: StaminaOpts): SpendResult;
  /** #51 */
  mergeWetIntervals(list: readonly WetInterval[]): WetInterval[];
  plotState(p: PlotInput, nowMs: number): PlotState;
  /**
   * #52 (สัญญาล่าสุด มติ #69 + #71 + #121 ข้อ ก) · `skillProgress` = ความคืบหน้าทักษะปลูก 0..1 (เลเวล ÷ เลเวลสูงสุด · E1 ยังไม่เคาะเลขเลเวล)
   * ฟังก์ชันคูณโบนัส 2★/5★ ที่ทักษะเต็มจาก `BALANCE.crops.skillStarBonusAtMax` เอง — ผู้เรียกไม่ต้องรู้ตัวเลข
   */
  rollHarvest(slot: CropSlot, wateredWholeTime: boolean, fertilizer: FertilizerKind | "none", skillProgress: number, rng: () => number): HarvestRoll;
  /** #77 */
  backpackSlots(level: number): number;
  addToBackpack(slots: readonly (Stack | null)[], s: Stack, level: number): { slots: (Stack | null)[]; overflow: Stack | null };
  /** #79 */
  canFertilize(tile: { tilled: boolean; fertilizer?: FertilizerKind; plantedAtMs?: number }, f: FertilizerKind): FertilizeCheck;
}
