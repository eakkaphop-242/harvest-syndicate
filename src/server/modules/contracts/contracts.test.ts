import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createMemoryDb } from "../../db/memory-db.js";
import { economyLedger, players } from "../../db/schema/index.js";
import type { Database } from "../../db/types.js";
import {
  acceptGuardContract,
  activeEmployersForGuard,
  cancelGuardContract,
  createGuardContract,
  listGuardContracts,
  settleExpiredGuardContracts,
} from "./service.js";

let db: Database;
let close: () => Promise<void>;
let employer: number;
let guard: number;
let other: number;
let now: number;

const cashOf = async (id: number) => (await db.select().from(players).where(eq(players.id, id)))[0]!.cash;
const code = (p: Promise<unknown>) => p.then(() => "ok", (e: { code?: string }) => e.code ?? String(e));

beforeAll(async () => ({ db, close } = await createMemoryDb()));
afterAll(() => close());
beforeEach(async () => {
  await db.delete(players);
  [{ id: employer }] = await db.insert(players).values({ name: "นายจ้าง", cash: 500 }).returning({ id: players.id });
  [{ id: guard }] = await db.insert(players).values({ name: "บอดี้การ์ด", cash: 100 }).returning({ id: players.id });
  [{ id: other }] = await db.insert(players).values({ name: "คนนอก", cash: 100 }).returning({ id: players.id });
  now = Date.UTC(2026, 11, 15, 12, 0, 0);
});

describe("Guard Contracts (F1)", () => {
  it("สร้างสัญญาหักเงินเข้า Escrow → รับสัญญา → active → หมดอายุจ่ายเงินครบและหมดสิทธิ์ทันที", async () => {
    const c = await createGuardContract(db, { employerId: employer, guardId: guard, wage: 200, durationSeconds: 600 }, now);
    expect(c.status).toBe("pending");
    expect(await cashOf(employer)).toBe(300);
    expect(await activeEmployersForGuard(db, guard, now)).toEqual([]);

    // คนอื่นกดรับไม่ได้
    expect(await code(acceptGuardContract(db, { contractId: c.id, guardId: other }, now))).toBe("not_allowed");

    const active = await acceptGuardContract(db, { contractId: c.id, guardId: guard }, now + 1_000);
    expect(active.status).toBe("active");
    expect(active.endsAt).toBe(now + 1_000 + 600_000);
    expect(await activeEmployersForGuard(db, guard, now + 300_000)).toEqual([employer]);

    // ครบกำหนดเวลา → activeEmployersForGuard หมดสิทธิ์ทันทีแม้ยังไม่ run settle
    const atEnd = active.endsAt!;
    expect(await activeEmployersForGuard(db, guard, atEnd)).toEqual([]);

    expect(await settleExpiredGuardContracts(db, atEnd)).toBe(1);
    expect(await cashOf(guard)).toBe(300);
    expect((await listGuardContracts(db, guard, atEnd))[0]!.status).toBe("completed");
  });

  it("กันจ้างตัวเอง เงินไม่พอ และจ้างซ้ำระหว่างสัญญาค้าง/ใช้งานอยู่", async () => {
    expect(await code(createGuardContract(db, { employerId: employer, guardId: employer, wage: 50, durationSeconds: 60 }, now))).toBe("contracts.self_hire");
    expect(await code(createGuardContract(db, { employerId: employer, guardId: guard, wage: 999, durationSeconds: 60 }, now))).toBe("ledger.insufficient_funds");

    await createGuardContract(db, { employerId: employer, guardId: guard, wage: 100, durationSeconds: 60 }, now);
    expect(await code(createGuardContract(db, { employerId: employer, guardId: guard, wage: 50, durationSeconds: 60 }, now))).toBe("contracts.already_exists");
  });

  it("ยกเลิกสัญญา pending หรือบอดี้การ์ดยกเลิกเอง → คืนเงิน Escrow ให้นายจ้างเต็มจำนวนและหมดสิทธิ์ทันที", async () => {
    const c1 = await createGuardContract(db, { employerId: employer, guardId: guard, wage: 150, durationSeconds: 600 }, now);
    await cancelGuardContract(db, { contractId: c1.id, actorId: employer }, now + 1_000);
    expect(await cashOf(employer)).toBe(500);

    const c2 = await createGuardContract(db, { employerId: employer, guardId: guard, wage: 150, durationSeconds: 600 }, now + 2_000);
    await acceptGuardContract(db, { contractId: c2.id, guardId: guard }, now + 3_000);
    expect(await activeEmployersForGuard(db, guard, now + 4_000)).toEqual([employer]);

    await cancelGuardContract(db, { contractId: c2.id, actorId: guard }, now + 10_000);
    expect(await cashOf(employer)).toBe(500);
    expect(await cashOf(guard)).toBe(100);
    expect(await activeEmployersForGuard(db, guard, now + 10_000)).toEqual([]);
  });

  it("นายจ้างยกเลิกกลางสัญญา active → จ่ายตามสัดส่วนเวลาให้บอดี้การ์ด + คืนส่วนที่เหลือ + หมดสิทธิ์ทันที", async () => {
    const c = await createGuardContract(db, { employerId: employer, guardId: guard, wage: 200, durationSeconds: 100 }, now);
    await acceptGuardContract(db, { contractId: c.id, guardId: guard }, now);
    await cancelGuardContract(db, { contractId: c.id, actorId: employer }, now + 25_000);

    expect(await cashOf(guard)).toBe(150); // 100 + 25% ของ 200 (50)
    expect(await cashOf(employer)).toBe(450); // 500 - 200 + 150
    expect(await activeEmployersForGuard(db, guard, now + 25_000)).toEqual([]);

    const ledgerReasons = (await db.select().from(economyLedger)).map((l) => l.reason);
    expect(ledgerReasons).toEqual(["contracts.escrow", "contracts.payout", "contracts.refund"]);
  });
});
