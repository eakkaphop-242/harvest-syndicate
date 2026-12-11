import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { GameError } from "../core/errors.js";
import { auditCash, changeCash } from "./ledger.js";
import { createMemoryDb } from "./memory-db.js";
import { economyLedger, inventoryItems, players } from "./schema/index.js";
import { withTx } from "./tx.js";
import type { Database } from "./types.js";

let db: Database;
let close: () => Promise<void>;
let pid: number;

beforeAll(async () => {
  ({ db, close } = await createMemoryDb());
  [{ id: pid }] = await db.insert(players).values({ name: "tester" }).returning({ id: players.id });
}, 30_000);
afterAll(() => close());

const cash = async () => (await db.select().from(players).where(eq(players.id, pid)))[0]!.cash;

describe("ledger", () => {
  it("เปลี่ยนเงิน = ยอดเปลี่ยน + มีแถว ledger พร้อม balance_after", async () => {
    const r = await withTx(db, (tx) => changeCash(tx, { playerId: pid, delta: 500, reason: "test.grant", refType: "test", refId: "1" }));
    expect(r).toMatchObject({ applied: true, balance: 500 });
    expect(await cash()).toBe(500);
    const [row] = await db.select().from(economyLedger).where(eq(economyLedger.id, r.ledgerId));
    expect(row).toMatchObject({ delta: 500, balanceAfter: 500, reason: "test.grant", refType: "test", refId: "1" });
    expect(row!.createdAt).toBeInstanceOf(Date);
  });

  it("idempotency key ซ้ำ → ไม่หักเบิ้ล (เช่น งานบิลถูกรันซ้ำหลัง restart)", async () => {
    const bill = { playerId: pid, delta: -100, reason: "billing.autopay", idempotencyKey: "billing:2026-12-11:tester" };
    const a = await withTx(db, (tx) => changeCash(tx, bill));
    const b = await withTx(db, (tx) => changeCash(tx, bill));
    expect([a.applied, b.applied]).toEqual([true, false]);
    expect(b.balance).toBe(a.balance);
    expect(await cash()).toBe(400);
  });

  it("เงินไม่พอ → GameError และทั้ง Tx ยกเลิก (ของที่ใส่ไปก่อนหน้าใน Tx ก็หาย)", async () => {
    const before = await db.select().from(inventoryItems);
    await expect(
      withTx(db, async (tx) => {
        await tx.insert(inventoryItems).values({ playerId: pid, container: "backpack", slot: 0, itemId: "seed.cabbage", qty: 1 });
        await changeCash(tx, { playerId: pid, delta: -999_999, reason: "market.buy" });
      }),
    ).rejects.toEqual(new GameError("ledger.insufficient_funds"));
    expect(await db.select().from(inventoryItems)).toEqual(before);
    expect(await cash()).toBe(400);
  });

  it("ซื้อของ: หักเงิน + ได้ของ ใน Tx เดียว", async () => {
    await withTx(db, async (tx) => {
      await changeCash(tx, { playerId: pid, delta: -50, reason: "market.buy", refType: "item", refId: "seed.cabbage" });
      await tx.insert(inventoryItems).values({ playerId: pid, container: "backpack", slot: 0, itemId: "seed.cabbage", qty: 5 });
    });
    expect(await cash()).toBe(350);
    expect(await db.select().from(inventoryItems).where(eq(inventoryItems.playerId, pid))).toHaveLength(1);
  });

  it("ยอดเงินตรงกับผลรวม ledger · แก้เงินตรงๆ ไม่ผ่าน ledger → auditCash จับได้", async () => {
    expect(await auditCash(db)).toEqual([]);
    await db.update(players).set({ cash: sql`${players.cash} + 1` }).where(eq(players.id, pid));
    expect(await auditCash(db)).toEqual([{ playerId: pid, cash: 351, ledgerSum: 350 }]);
    await db.update(players).set({ cash: 350 }).where(eq(players.id, pid));
  });

  it("DB กันค่าผิด: เงินติดลบ, จำนวนของ 0, ดาวนอก 1–5", async () => {
    await expect(db.update(players).set({ cash: -1 }).where(eq(players.id, pid))).rejects.toThrow();
    await expect(db.insert(inventoryItems).values({ playerId: pid, container: "silo", itemId: "x", qty: 0 })).rejects.toThrow();
    await expect(db.insert(inventoryItems).values({ playerId: pid, container: "silo", itemId: "x", qty: 1, star: 6 })).rejects.toThrow();
  });

  it("delta ต้องเป็นจำนวนเต็มไม่เป็น 0", async () => {
    await expect(withTx(db, (tx) => changeCash(tx, { playerId: pid, delta: 1.5, reason: "x" }))).rejects.toThrow(/integer/);
    await expect(withTx(db, (tx) => changeCash(tx, { playerId: pid, delta: 0, reason: "x" }))).rejects.toThrow(/integer/);
  });
});
