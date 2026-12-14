import { and, eq, gt, inArray, lte, sql } from "drizzle-orm";
import { BALANCE } from "../../shared/balance-config.js";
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
 * `windowMs` ต้องส่งเอง · `actions` ไม่ส่ง = นับทุก Action · เกณฑ์ Q4 ใช้ `productiveStaminaLast24h` ด้านล่าง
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

const DAY_MS = 24 * 3_600_000;

/**
 * Stamina ที่ใช้ "ผลิตจริง" ใน 24 ชม.ล่าสุด (เกณฑ์ Q4 · มติ #132: นับเฉพาะ `BALANCE.antiAlt.productiveActions`)
 * เทียบกับ `BALANCE.antiAlt.minStaminaLast24h` — ใช้กับโจรแล้ว · ตลาด/ประมูล/ล่าค่าหัว/ประกันภัยใช้ตัวเดียวกันได้
 */
export const productiveStaminaLast24h = (tx: Tx | Database, playerId: number, nowMs: number): Promise<number> =>
  staminaSpentSince(tx, playerId, nowMs, DAY_MS, BALANCE.antiAlt.productiveActions);
