import { and, eq, sql } from "drizzle-orm";
import { GameError } from "../core/errors.js";
import { economyLedger, players } from "./schema/index.js";
import type { Database, Tx } from "./types.js";

export interface CashChange {
  playerId: number;
  /** + ได้เงิน / − เสียเงิน (จำนวนเต็ม) */
  delta: number;
  /** เหตุผลแบบ `<module>.<action>` เช่น "market.sell", "billing.autopay" */
  reason: string;
  /** มาจากอะไร เช่น ("bill", "55") */
  refType?: string;
  refId?: string;
  /**
   * กุญแจกันซ้ำ — งานตามรอบต้องใส่เสมอ เช่น `billing:2026-12-11:42`
   * ถ้าเคยบันทึกแล้ว จะไม่เปลี่ยนเงินอีก (คืน `applied: false`)
   */
  idempotencyKey?: string;
}

export interface CashResult {
  applied: boolean;
  /** ยอดหลังรายการ (ถ้าซ้ำ = ยอดของรายการเดิม) */
  balance: number;
  ledgerId: number;
}

/**
 * ทางเดียวที่เปลี่ยน `players.cash` — อัปเดตยอด + เขียน ledger ใน Tx เดียวกัน (เรียกใน `withTx`)
 * เงินไม่พอ → `GameError("ledger.insufficient_funds")` ทั้ง Tx ถูกยกเลิก (ของที่เขียนไปแล้วใน Tx นี้ก็ยกเลิกด้วย)
 */
export async function changeCash(tx: Tx, c: CashChange): Promise<CashResult> {
  if (!Number.isSafeInteger(c.delta) || c.delta === 0) throw new Error(`changeCash: delta must be a non-zero integer (${c.delta})`);

  if (c.idempotencyKey) {
    const [dup] = await tx
      .select({ id: economyLedger.id, balance: economyLedger.balanceAfter })
      .from(economyLedger)
      .where(eq(economyLedger.idempotencyKey, c.idempotencyKey));
    if (dup) return { applied: false, balance: dup.balance, ledgerId: dup.id };
  }

  // UPDATE แบบมีเงื่อนไข = ล็อกแถวผู้เล่น + กันติดลบในคำสั่งเดียว
  const [row] = await tx
    .update(players)
    .set({ cash: sql`${players.cash} + ${c.delta}` })
    .where(and(eq(players.id, c.playerId), sql`${players.cash} + ${c.delta} >= 0`))
    .returning({ cash: players.cash });
  if (!row) {
    const [exists] = await tx.select({ id: players.id }).from(players).where(eq(players.id, c.playerId));
    if (!exists) throw new Error(`changeCash: player ${c.playerId} not found`);
    throw new GameError("ledger.insufficient_funds");
  }

  const [entry] = await tx
    .insert(economyLedger)
    .values({
      playerId: c.playerId,
      delta: c.delta,
      balanceAfter: row.cash,
      reason: c.reason,
      refType: c.refType,
      refId: c.refId,
      idempotencyKey: c.idempotencyKey,
    })
    .returning({ id: economyLedger.id });
  return { applied: true, balance: row.cash, ledgerId: entry!.id };
}

/** ตรวจบัญชี: ยอดเงินปัจจุบันต้องเท่ากับผลรวม ledger — คืนรายชื่อผู้เล่นที่ไม่ตรง */
export async function auditCash(db: Pick<Database, "execute">) {
  const res = await db.execute(sql`
    select p.id, p.cash, coalesce(sum(l.delta), 0)::bigint as ledger_sum
    from players p left join economy_ledger l on l.player_id = p.id
    group by p.id, p.cash
    having p.cash <> coalesce(sum(l.delta), 0)`);
  return (res as unknown as { rows: { id: number; cash: string; ledger_sum: string }[] }).rows.map((r) => ({
    playerId: Number(r.id),
    cash: Number(r.cash),
    ledgerSum: Number(r.ledger_sum),
  }));
}
