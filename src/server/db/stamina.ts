import { and, eq, gt, inArray, lte, sql } from "drizzle-orm";
import { staminaWindowStartMs, type StaminaAction } from "../../shared/stamina.js";
import { staminaEvents } from "./schema/index.js";
import type { Database, Tx } from "./types.js";

/** บันทึกว่าใช้ Stamina ไปเท่านี้ (เรียกใน Tx เดียวกับที่หักจริง) — `amount` ≤ 0 ไม่เขียน */
export async function recordStaminaSpend(tx: Tx | Database, e: { playerId: number; action: StaminaAction; amount: number; at: Date }) {
  if (!(e.amount > 0)) return;
  await tx.insert(staminaEvents).values({ playerId: e.playerId, action: e.action, amount: e.amount, createdAt: e.at });
}

/**
 * Stamina ที่ผู้เล่นใช้ในช่วง `(now − windowMs, now]` (ขอบตรงกับ `staminaSpentInWindow` ใน shared)
 * `windowMs` ต้องส่งเอง · `actions` ไม่ส่ง = นับทุก Action — #132 เป็นคนตัดสินว่า Action ไหนนับเป็น "ทำงานจริง"
 */
export async function staminaSpentSince(
  tx: Tx | Database,
  playerId: number,
  nowMs: number,
  windowMs: number,
  actions?: readonly StaminaAction[],
): Promise<number> {
  const [r] = await tx.select({ total: sql<number>`coalesce(sum(${staminaEvents.amount}), 0)::float8` }).from(staminaEvents).where(and(
    eq(staminaEvents.playerId, playerId),
    gt(staminaEvents.createdAt, new Date(staminaWindowStartMs(nowMs, windowMs))),
    lte(staminaEvents.createdAt, new Date(nowMs)),
    actions ? (actions.length ? inArray(staminaEvents.action, [...actions]) : sql`false`) : undefined,
  ));
  return Number(r?.total ?? 0);
}
