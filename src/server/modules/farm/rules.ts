import type { BALANCE } from "../../../shared/balance-config.js";
import { rollHarvest, type HarvestRoll, type Star } from "../../../shared/crop-harvest.js";
import type { CropSlot, FertilizerKind } from "../../../shared/items.js";

export type { HarvestRoll, Star };

/**
 * กติกาทำฟาร์ม = ฟังก์ชันล้วนใน `src/shared/` ที่ทีมทำ (หมวด A) — ฝั่ง server แค่ "ลงมือ" ตามผล
 * type ด้านล่างคัดจาก "สัญญา" ในแต่ละ issue · เมื่อ PR ของ issue นั้น merge ให้ต่อของจริงใน `farm/index.ts`
 */

// ----- #75 Stamina (src/shared/stamina.ts) -----
export type StaminaAction = keyof typeof BALANCE.stamina.cost;
export interface StaminaState { value: number; updatedAtMs: number }
export type SpendResult = { ok: true; next: StaminaState } | { ok: false; code: "NOT_ENOUGH" };

// ----- #51 การโต (src/shared/crop-growth.ts) -----
export interface WetInterval { fromMs: number; toMs: number }
export interface PlotInput {
  slot: CropSlot;
  plantedAtMs: number;
  lastHarvestAtMs?: number;
  wet: WetInterval[];
  fertilizer?: FertilizerKind;
}
/**
 * `wateredWholeTime` เพิ่มตามมติ #117 ข้อ 1 (สัญญา #51 → #52): ไม่มีช่วงดินแห้งหลังรดครั้งแรก ·
 * ผ่อนผันหว่าน→รดครั้งแรก · regrow นับแยกแต่ละรอบเก็บ — กติกานี้อยู่ใน #51 server ไม่คิดเอง
 */
export interface PlotState { grownMs: number; progress: number; ready: boolean; dry: boolean; wateredWholeTime: boolean }

// ----- #52 เก็บเกี่ยว (src/shared/crop-harvest.ts — ต่อของจริงแล้ว) -----
// `Star` / `HarvestRoll` นิยามที่ shared (ดาวของแต่ละผล · สุ่มทีละผล จึงไม่ใช่ `{count, star}` ก้อนเดียว) แล้ว re-export ไว้ด้านบน

// ----- #77 กระเป๋า (src/shared/inventory.ts) -----
/** ⚠️ สัญญา #77 ให้ star เป็น 1–5 เสมอ แต่เมล็ด/ปุ๋ยไม่มีดาว → ช่องพวกนั้นส่ง star = null (ขอให้ #77 รองรับ null) */
export interface Stack { itemId: string; star: Star; rotten: boolean; count: number; agedHours: number }

// ----- #79 ปุ๋ย (src/shared/fertilizer.ts) -----
export type FertilizeCheck = { ok: boolean; code?: "NOT_TILLED" | "ALREADY_FERTILIZED" };

export interface FarmRules {
  /** #75 */
  spend(s: StaminaState, action: StaminaAction, nowMs: number): SpendResult;
  /** #51 */
  mergeWetIntervals(list: WetInterval[]): WetInterval[];
  plotState(p: PlotInput, nowMs: number): PlotState;
  /**
   * #52 (สัญญาล่าสุด มติ #69 + #71 + #121 ข้อ ก) · `skillProgress` = ความคืบหน้าทักษะปลูก 0..1 (เลเวล ÷ เลเวลสูงสุด · E1 ยังไม่เคาะเลขเลเวล)
   * ฟังก์ชันคูณโบนัส 2★/5★ ที่ทักษะเต็มจาก `BALANCE.crops.skillStarBonusAtMax` เอง — ผู้เรียกไม่ต้องรู้ตัวเลข
   */
  rollHarvest(slot: CropSlot, wateredWholeTime: boolean, fertilizer: FertilizerKind | "none", skillProgress: number, rng: () => number): HarvestRoll;
  /** #77 */
  backpackSlots(level: number): number;
  addToBackpack(slots: (Stack | null)[], s: Stack, level: number): { slots: (Stack | null)[]; overflow: Stack | null };
  /** #79 */
  canFertilize(tile: { tilled: boolean; fertilizer?: FertilizerKind; plantedAtMs?: number }, f: FertilizerKind): FertilizeCheck;
}

const WAITING: Record<keyof FarmRules, string> = {
  spend: "#75", mergeWetIntervals: "#51", plotState: "#51", rollHarvest: "#52",
  backpackSlots: "#77", addToBackpack: "#77", canFertilize: "#79",
};

/** กติกาที่ PR ของทีม merge แล้ว — เพิ่มทีละตัวเมื่อ issue นั้นเสร็จ (ที่เหลือยัง "รอ" ใน `pendingFarmRules`) */
const implemented: Partial<FarmRules> = { rollHarvest };

/** ตัวที่ merge แล้วใช้ของจริง · ตัวที่ยังไม่มี เรียกแล้วพังพร้อมบอกว่ารอ issue ไหน (ack = internal_error, รายละเอียดอยู่ใน log) */
export const pendingFarmRules: FarmRules = new Proxy({} as FarmRules, {
  get: (_t, name: string) =>
    implemented[name as keyof FarmRules] ??
    (() => { throw new Error(`กติกาฟาร์ม ${name} ยังไม่มี — รอ ${WAITING[name as keyof FarmRules] ?? "?"}`); }),
});
