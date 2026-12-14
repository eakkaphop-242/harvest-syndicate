import { and, eq, gt, inArray, lte, sql } from "drizzle-orm";
import { BALANCE } from "../../shared/balance-config.js";
import { staminaWindowStartMs, type StaminaAction } from "../../shared/stamina.js";
import { staminaEvents } from "./schema/index.js";
import type { Database, Tx } from "./types.js";

const isProductive = (action: StaminaAction) => (BALANCE.antiAlt.productiveActions as readonly StaminaAction[]).includes(action);

/**
 * บันทึกว่าใช้ Stamina ไปเท่านี้ (เรียกใน Tx เดียวกับที่หักจริง) — `amount` ≤ 0 ไม่เขียน
 * แต้มงานผลิต = `amount` ถ้าเป็น `productiveActions` · `wasted` = ทำแล้วไม่เกิดผล (รดช่องที่ยังเปียก) → 0 แต้ม
 */
export async function recordStaminaSpend(tx: Tx | Database, e: { playerId: number; action: StaminaAction; amount: number; at: Date; wasted?: boolean }) {
  if (!(e.amount > 0)) return;
  const points = isProductive(e.action) && !e.wasted ? e.amount : 0;
  await tx.insert(staminaEvents).values({ playerId: e.playerId, action: e.action, amount: e.amount, points, createdAt: e.at });
}

/** บันทึกงานผลิตที่ไม่เสีย Stamina (ปลูก/เก็บเกี่ยว) — แต้มตาม `BALANCE.antiAlt.productivePoints` */
export async function recordProductiveWork(tx: Tx | Database, e: { playerId: number; action: keyof typeof BALANCE.antiAlt.productivePoints; at: Date }) {
  await tx.insert(staminaEvents).values({ playerId: e.playerId, action: e.action, amount: 0, points: BALANCE.antiAlt.productivePoints[e.action], createdAt: e.at });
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
 * แต้มงานผลิตใน 24 ชม.ล่าสุด (เกณฑ์ Q4 · มติ #132 + มติรดน้ำซ้ำ 2026-12-14): Stamina ที่ใช้กับ `productiveActions` + แต้มปลูก/เก็บเกี่ยว
 * ไม่นับร่ายขโมย/หวด/รดช่องที่ยังเปียก · เทียบกับ `BALANCE.antiAlt.minStaminaLast24h` — ตลาด/ประมูล/ล่าค่าหัว/ประกันภัยใช้ตัวเดียวกันได้
 */
export async function productiveStaminaLast24h(tx: Tx | Database, playerId: number, nowMs: number): Promise<number> {
  const [r] = await tx.select({ total: sql<number>`coalesce(sum(${staminaEvents.points}), 0)::float8` }).from(staminaEvents).where(and(
    eq(staminaEvents.playerId, playerId),
    gt(staminaEvents.createdAt, new Date(staminaWindowStartMs(nowMs, DAY_MS))),
    lte(staminaEvents.createdAt, new Date(nowMs)),
  ));
  return Number(r?.total ?? 0);
}
