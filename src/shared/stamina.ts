import { BALANCE } from "./balance-config.js";

/**
 * Stamina แบบ lazy (#75 · มติ #74 · docs/game-design/16 ข้อ 1.0) — ฟังก์ชันล้วน ไม่มี tick ไม่แตะ DB
 * เก็บแค่ `{ value, updatedAtMs }` ณ ครั้งล่าสุดที่เปลี่ยน แล้วคำนวณค่าปัจจุบันจากเวลาที่ผ่านไป
 * ตัวเลขทุกตัวมาจาก `BALANCE.stamina` (หลอด/อัตราฟื้น/ค่าแรง) — ที่นี่ไม่มีเลขเกม
 *
 * - หว่าน/ใส่ปุ๋ย/เก็บเกี่ยว/คุย NPC = 0 → ไม่ต้องเรียก `spend` (ไม่อยู่ใน `cost`)
 * - ร่ายขโมยหักตอน **เริ่มร่าย** → ผู้เรียกเรียก `spend(..., "stealCast", ...)` ตอนเริ่ม
 * - ค่าที่ได้เป็นทศนิยม (15/ชม. = 0.25/นาที) — UI ปัดลงเอง · เทียบ "พอจ่าย" ด้วยค่าจริงไม่ปัด
 */
export type StaminaAction = keyof typeof BALANCE.stamina.cost;
export interface StaminaState { value: number; updatedAtMs: number }
export interface StaminaOpts {
  /**
   * หิวหมด = หยุดฟื้น (docs/game-design/16 ข้อ 1.1) — ตัวเลขหิวยังไม่เคาะ (B5) รับเป็นพารามิเตอร์
   * ⚠️ เก็บเวลาไว้ตัวเดียว: ผู้เรียก (B5) ต้อง `settleStamina` ตอนเปลี่ยนสถานะ หิว↔ไม่หิว ไม่งั้นช่วงที่ถูกบล็อกจะถูกนับฟื้นย้อนหลัง
   */
  regenBlocked?: boolean;
}
export type SpendResult = { ok: true; next: StaminaState } | { ok: false; code: "NOT_ENOUGH" };

const HOUR_MS = 3_600_000;

/** Stamina ณ เวลา `nowMs` — ฟื้นตามชั่วโมงจริง ตันที่ `max` · เวลาถอยหลัง (now < updatedAt) = ไม่ฟื้น ไม่ลดค่า */
export function staminaNow(s: StaminaState, nowMs: number, opts?: StaminaOpts): number {
  const { max, regenPerRealHour } = BALANCE.stamina;
  const elapsedMs = nowMs - s.updatedAtMs;
  if (opts?.regenBlocked || !(elapsedMs > 0)) return s.value;
  // คูณก่อนหาร (ฟื้นจาก 0 ครบ max ÷ อัตรา ชม. ต้องได้ max พอดี ไม่คลาดทศนิยม)
  return Math.min(max, s.value + (elapsedMs * regenPerRealHour) / HOUR_MS);
}

/**
 * บันทึกค่า ณ ตอนนี้ลง state (ฟื้นถึงตอนนี้แล้วตั้ง updatedAt = now)
 * `updatedAt` ไม่ถอยหลัง — นาฬิกาที่เพี้ยนย้อนกลับจะไม่ทำให้ฟื้นซ้ำสองรอบ
 */
export function settleStamina(s: StaminaState, nowMs: number, opts?: StaminaOpts): StaminaState {
  return { value: staminaNow(s, nowMs, opts), updatedAtMs: Math.max(s.updatedAtMs, nowMs) };
}

/** หักค่าแรงของ Action — ฟื้นถึงตอนนี้ก่อนแล้วค่อยหัก · หลอดพอดีค่าแรง = ผ่าน · ไม่พอ = `NOT_ENOUGH` (ไม่แก้ state เดิม) */
export function spend(s: StaminaState, action: StaminaAction, nowMs: number, opts?: StaminaOpts): SpendResult {
  const have = staminaNow(s, nowMs, opts);
  const need = BALANCE.stamina.cost[action];
  if (have < need) return { ok: false, code: "NOT_ENOUGH" };
  return { ok: true, next: { value: have - need, updatedAtMs: Math.max(s.updatedAtMs, nowMs) } };
}

// ---------- ประวัติการใช้ (#75 ข้อเพิ่ม → ใช้โดย #132 เกณฑ์ Q4 และตลาด/ประมูล) ----------

/** 1 ครั้งที่ใช้ Stamina (เก็บของผู้เล่นคนเดียว — คนที่กรองแถวมาให้เป็นผู้เรียก) */
export interface StaminaSpendRecord { action: StaminaAction; amount: number; atMs: number }

/** ต้นหน้าต่างย้อนหลัง (ไม่รวมขอบนี้): บันทึกที่อายุครบ `windowMs` พอดีถือว่าหลุดหน้าต่างแล้ว */
export const staminaWindowStartMs = (nowMs: number, windowMs: number) => nowMs - windowMs;

/**
 * รวม Stamina ที่ใช้ในช่วง `(now − windowMs, now]` · บันทึกในอนาคตไม่นับ
 * `windowMs` และ `actions` เป็นพารามิเตอร์: ความยาวหน้าต่างของแต่ละเกณฑ์และ "Action ไหนนับเป็นทำงานจริง"
 * ผู้เรียกเป็นคนส่ง (เกณฑ์ Q4 ใช้ `BALANCE.antiAlt.productiveActions` — มติ #132) · ไม่ส่ง `actions` = นับทุก Action
 */
export function staminaSpentInWindow(
  records: readonly StaminaSpendRecord[],
  nowMs: number,
  windowMs: number,
  actions?: readonly StaminaAction[],
): number {
  const from = staminaWindowStartMs(nowMs, windowMs);
  let total = 0;
  for (const r of records) {
    if (r.atMs > from && r.atMs <= nowMs && (!actions || actions.includes(r.action))) total += r.amount;
  }
  return total;
}
