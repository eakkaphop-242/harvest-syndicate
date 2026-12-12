import type { HarvestRoll, Star } from "../../../shared/crop-harvest.js";
import type { CropSlot, FertilizerKind } from "../../../shared/items.js";
import type { SpendResult, StaminaAction, StaminaOpts, StaminaState } from "../../../shared/stamina.js";

export type { SpendResult, StaminaAction, StaminaOpts, StaminaState };

export type { HarvestRoll, Star };

/**
 * กติกาทำฟาร์ม = ฟังก์ชันล้วนใน `src/shared/` ที่ทีมทำ (หมวด A) — ฝั่ง server แค่ "ลงมือ" ตามผล
 * type ด้านล่างคัดจาก "สัญญา" ในแต่ละ issue · เมื่อ PR ของ issue นั้น merge ให้ต่อของจริงใน `farm/index.ts`
 */

// ----- #75 Stamina: ของจริงอยู่ที่ src/shared/stamina.ts (type ด้านบน re-export จากที่นั่น) -----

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
  /** #75 (`opts.regenBlocked` = หิวหมด — B5 ยังไม่มี ฝั่ง server ยังไม่ส่ง) */
  spend(s: StaminaState, action: StaminaAction, nowMs: number, opts?: StaminaOpts): SpendResult;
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

/** กติกาที่ยังรอ PR ของทีม → เลข issue (#75/#52 ต่อของจริงแล้ว จึงไม่อยู่ในนี้) */
const WAITING: Record<Exclude<keyof FarmRules, "spend" | "rollHarvest">, string> = {
  mergeWetIntervals: "#51", plotState: "#51",
  backpackSlots: "#77", addToBackpack: "#77", canFertilize: "#79",
};

/**
 * ประกอบกติกา: ตัวที่ต่อของจริงแล้ว (`real`) ใช้ของจริง · ที่เหลือเรียกแล้วพังพร้อมบอกว่ารอ issue ไหน
 * (ack = internal_error, รายละเอียดอยู่ใน log · พังกลางทาง = Tx ย้อนกลับทั้งก้อน)
 * เมื่อ PR ของ issue ไหน merge ให้เพิ่มของจริงเข้า `real` ใน `farm/index.ts` แล้วลบออกจาก `WAITING`
 */
export const farmRulesWith = (real: Partial<FarmRules>): FarmRules =>
  new Proxy({} as FarmRules, {
    get: (_t, name: string) =>
      real[name as keyof FarmRules] ?? (() => { throw new Error(`กติกาฟาร์ม ${name} ยังไม่มี — รอ ${WAITING[name as keyof typeof WAITING] ?? "?"}`); }),
  });

/** ยังไม่ต่อกติกาจริงสักตัว (ใช้ในเทสที่ต้องการเห็นว่ารอ issue ไหน) */
export const pendingFarmRules: FarmRules = farmRulesWith({});
