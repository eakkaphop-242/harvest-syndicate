import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { changeCash } from "../../db/ledger.js";
import { recordEvent } from "../../db/events.js";
import { createMemoryDb } from "../../db/memory-db.js";
import { bills, players } from "../../db/schema/index.js";
import { withTx } from "../../db/tx.js";
import type { Database } from "../../db/types.js";
import { issueBill } from "./billing.js";
import { getPlayerMarketSummary, payBillNow } from "./summary.js";

const NOW = Date.parse("2026-12-16T08:00:00Z");
let db: Database;
let close: () => Promise<void>;
let pid: number;

beforeAll(async () => ({ db, close } = await createMemoryDb()), 30_000);
afterAll(() => close());
beforeEach(async () => {
  await db.delete(bills);
  await db.delete(players);
  [{ id: pid }] = await db
    .insert(players)
    .values({ name: "summary-tester", lastSeenAt: new Date(NOW - 12 * 3_600_000) })
    .returning({ id: players.id });
  await withTx(db, (tx) => changeCash(tx, { playerId: pid, delta: 300, reason: "test.grant" }));
});

describe("Market Summary & Manual Bill Payment", () => {
  it("returns absence summary and unpaid bills, then pays a bill atomically", async () => {
    const billId = await withTx(db, async (tx) => {
      await recordEvent(tx, {
        playerId: pid,
        kind: "bin.sold",
        amount: 120,
        payload: { period: 1 },
        at: new Date(NOW - 3_600_000),
      });
      return issueBill(tx, {
        playerId: pid,
        kind: "fridge.power",
        amount: 45,
        issuedAt: new Date(NOW - 2 * 3_600_000),
        idempotencyKey: `test-bill:${pid}:1`,
      });
    });

    const summary = await getPlayerMarketSummary(db, pid, NOW);
    expect(summary.absence.binIncome).toBe(120);
    expect(summary.absence.binSales).toBe(1);
    expect(summary.unpaidBills).toHaveLength(1);
    expect(summary.totalOwed).toBe(45);

    const paid = await payBillNow(db, { playerId: pid, billId: billId! }, NOW);
    expect(paid.paidAmount).toBe(45);
    expect(paid.coins).toBe(255);

    const after = await getPlayerMarketSummary(db, pid, NOW);
    expect(after.unpaidBills).toHaveLength(0);
    expect(after.totalOwed).toBe(0);
  });

  it("rejects bill payment when player has insufficient funds", async () => {
    const billId = await withTx(db, (tx) =>
      issueBill(tx, {
        playerId: pid,
        kind: "plot.upkeep",
        amount: 500,
        issuedAt: new Date(NOW - 3_600_000),
        idempotencyKey: `test-bill:${pid}:2`,
      }),
    );

    await expect(payBillNow(db, { playerId: pid, billId: billId! }, NOW)).rejects.toThrow("ledger.insufficient_funds");
  });
});
