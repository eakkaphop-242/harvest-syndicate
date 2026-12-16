import { and, asc, eq, isNull } from "drizzle-orm";
import { billingRules } from "../../../shared/billing.js";
import { GameError } from "../../core/errors.js";
import { absenceSummary, recordEvent, type AbsenceSummary } from "../../db/events.js";
import { changeCash } from "../../db/ledger.js";
import { bills, players } from "../../db/schema/index.js";
import { withTx } from "../../db/tx.js";
import type { Database, Tx } from "../../db/types.js";

export interface UnpaidBillView {
  id: number;
  kind: string;
  amount: number;
  lateFee: number;
  seized: number;
  owed: number;
  issuedAt: string;
  warn: boolean;
  graceLeftHours: number;
}

export interface PlayerMarketSummary {
  absence: AbsenceSummary;
  unpaidBills: UnpaidBillView[];
  totalOwed: number;
}

/** สรุปเหตุการณ์ระหว่างไม่อยู่ + รายการบิลค้างจ่ายของผู้เล่น */
export async function getPlayerMarketSummary(
  db: Database,
  playerId: number,
  now: number,
): Promise<PlayerMarketSummary> {
  const [player] = await db.select({ lastSeenAt: players.lastSeenAt }).from(players).where(eq(players.id, playerId));
  const since = player?.lastSeenAt ?? new Date(now - 24 * 3_600_000);
  const absence = await absenceSummary(db, playerId, since);

  const unpaidRows = await db
    .select()
    .from(bills)
    .where(and(eq(bills.playerId, playerId), isNull(bills.paidAt)))
    .orderBy(asc(bills.issuedAt), asc(bills.id));

  const unpaidBills: UnpaidBillView[] = unpaidRows.map((b) => {
    const status = billingRules.billStatus({ issuedAtMs: b.issuedAt.getTime(), amount: b.amount }, now);
    const effectiveLateFee = Math.max(b.lateFee, status.lateFee);
    const owed = Math.max(0, b.amount + effectiveLateFee - b.seized);
    return {
      id: b.id,
      kind: b.kind,
      amount: b.amount,
      lateFee: effectiveLateFee,
      seized: b.seized,
      owed,
      issuedAt: b.issuedAt.toISOString(),
      warn: status.warn,
      graceLeftHours: Number(status.graceLeftHours.toFixed(1)),
    };
  });

  const totalOwed = unpaidBills.reduce((sum, b) => sum + b.owed, 0);
  return { absence, unpaidBills, totalOwed };
}

/** จ่ายบิลค้างด้วยตัวเองก่อนรอบ Auto-Pay — หักผ่าน ledger + บันทึก event ใน Tx เดียว */
export async function payBillNow(
  db: Database,
  input: { playerId: number; billId: number },
  now: number,
) {
  if (!Number.isSafeInteger(input.billId) || input.billId <= 0) {
    throw new GameError("invalid_payload");
  }
  return withTx(db, async (tx: Tx) => {
    const [b] = await tx
      .select()
      .from(bills)
      .where(and(eq(bills.id, input.billId), eq(bills.playerId, input.playerId), isNull(bills.paidAt)))
      .for("update");
    if (!b) throw new GameError("farm.no_item");

    const status = billingRules.billStatus({ issuedAtMs: b.issuedAt.getTime(), amount: b.amount }, now);
    const effectiveLateFee = Math.max(b.lateFee, status.lateFee);
    const owed = Math.max(0, b.amount + effectiveLateFee - b.seized);
    const nowDate = new Date(now);

    let coins: number;
    if (owed > 0) {
      const cash = await changeCash(tx, {
        playerId: input.playerId,
        delta: -owed,
        reason: "market.billing",
        refType: "bill",
        refId: String(b.id),
        idempotencyKey: `bill:${b.id}:pay`,
      });
      coins = cash.balance;
    } else {
      const [p] = await tx.select({ cash: players.cash }).from(players).where(eq(players.id, input.playerId));
      coins = p?.cash ?? 0;
    }

    await tx
      .update(bills)
      .set({ lateFee: effectiveLateFee, paidAt: nowDate })
      .where(eq(bills.id, b.id));

    await recordEvent(tx, {
      playerId: input.playerId,
      kind: "bill.paid",
      amount: -owed,
      payload: { billId: b.id, kind: b.kind, manual: true },
      at: nowDate,
    });

    return { coins, billId: b.id, paidAmount: owed };
  });
}
