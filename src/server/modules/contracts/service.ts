import { and, desc, eq, gt, inArray, lte, or } from "drizzle-orm";
import { GameError } from "../../core/errors.js";
import { changeCash } from "../../db/ledger.js";
import { guardContracts, players } from "../../db/schema/index.js";
import { withTx } from "../../db/tx.js";
import type { Database, Tx } from "../../db/types.js";

export type GuardContractStatus = "pending" | "active" | "completed" | "cancelled";

export interface GuardContractView {
  id: number;
  employerId: number;
  guardId: number;
  wage: number;
  durationSeconds: number;
  status: GuardContractStatus;
  startsAt: number | null;
  endsAt: number | null;
  createdAt: number;
  endedAt: number | null;
}

function toView(row: typeof guardContracts.$inferSelect): GuardContractView {
  return {
    id: row.id,
    employerId: row.employerId,
    guardId: row.guardId,
    wage: row.wage,
    durationSeconds: row.durationSeconds,
    status: row.status as GuardContractStatus,
    startsAt: row.startsAt ? row.startsAt.getTime() : null,
    endsAt: row.endsAt ? row.endsAt.getTime() : null,
    createdAt: row.createdAt.getTime(),
    endedAt: row.endedAt ? row.endedAt.getTime() : null,
  };
}

/**
 * สร้างคำขอจ้างบอดี้การ์ดเฝ้าฟาร์ม (F1) — หักค่าจ้างพักไว้ที่ระบบกลาง (`Escrow`) ทันทีถ้า `wage > 0`
 */
export async function createGuardContract(
  db: Database,
  input: { employerId: number; guardId: number; wage: number; durationSeconds: number },
  now = Date.now(),
): Promise<GuardContractView> {
  if (input.employerId === input.guardId) throw new GameError("contracts.self_hire");
  if (!Number.isInteger(input.wage) || input.wage < 0) throw new GameError("invalid_payload");
  if (!Number.isInteger(input.durationSeconds) || input.durationSeconds <= 0) throw new GameError("invalid_payload");

  return withTx(db, async (tx) => {
    const [guard] = await tx.select({ id: players.id }).from(players).where(eq(players.id, input.guardId));
    if (!guard) throw new GameError("contracts.not_found");

    // ปิดสัญญาที่หมดอายุแล้วของคู่นี้ก่อน กันบล็อกการจ้างรอบใหม่
    const existing = await tx
      .select()
      .from(guardContracts)
      .where(
        and(
          eq(guardContracts.employerId, input.employerId),
          eq(guardContracts.guardId, input.guardId),
          inArray(guardContracts.status, ["pending", "active"]),
        ),
      )
      .for("update");

    for (const c of existing) {
      if (c.status === "active" && c.endsAt && c.endsAt.getTime() <= now) {
        await settleContractTx(tx, c, now);
      } else {
        throw new GameError("contracts.already_exists");
      }
    }

    const [created] = await tx
      .insert(guardContracts)
      .values({
        employerId: input.employerId,
        guardId: input.guardId,
        wage: input.wage,
        durationSeconds: input.durationSeconds,
        status: "pending",
        createdAt: new Date(now),
      })
      .returning();

    if (input.wage > 0) {
      await changeCash(tx, {
        playerId: input.employerId,
        delta: -input.wage,
        reason: "contracts.escrow",
        refType: "guard_contract",
        refId: String(created!.id),
        idempotencyKey: `contract:escrow:${created!.id}`,
      });
    }
    return toView(created!);
  });
}

/**
 * บอดี้การ์ดกดรับสัญญาที่รอตอบรับ (`pending` → `active`)
 */
export async function acceptGuardContract(
  db: Database,
  input: { contractId: number; guardId: number },
  now = Date.now(),
): Promise<GuardContractView> {
  return withTx(db, async (tx) => {
    const [row] = await tx
      .select()
      .from(guardContracts)
      .where(eq(guardContracts.id, input.contractId))
      .for("update");
    if (!row) throw new GameError("contracts.not_found");
    if (row.guardId !== input.guardId) throw new GameError("not_allowed");
    if (row.status !== "pending") throw new GameError("contracts.invalid_state");

    const startsAt = new Date(now);
    const endsAt = new Date(now + row.durationSeconds * 1000);
    const [updated] = await tx
      .update(guardContracts)
      .set({ status: "active", startsAt, endsAt })
      .where(eq(guardContracts.id, row.id))
      .returning();
    return toView(updated!);
  });
}

/**
 * ยกเลิกสัญญา (`pending` หรือ `active`) — หมดสิทธิ์เฝ้าฟาร์มทันที
 * - ถ้า `pending` หรือบอดี้การ์ดยกเลิกเอง: คืนเงิน Escrow ให้ผู้จ้างเต็มจำนวน
 * - ถ้านายจ้างยกเลิกสัญญาที่ `active` อยู่: จ่ายให้บอดี้การ์ดตามสัดส่วนเวลาที่เฝ้าไปแล้ว และคืนส่วนที่เหลือให้นายจ้าง
 */
export async function cancelGuardContract(
  db: Database,
  input: { contractId: number; actorId: number },
  now = Date.now(),
): Promise<GuardContractView> {
  return withTx(db, async (tx) => {
    const [row] = await tx
      .select()
      .from(guardContracts)
      .where(eq(guardContracts.id, input.contractId))
      .for("update");
    if (!row) throw new GameError("contracts.not_found");
    if (row.employerId !== input.actorId && row.guardId !== input.actorId) throw new GameError("not_allowed");
    if (row.status !== "pending" && row.status !== "active") throw new GameError("contracts.invalid_state");

    // ถ้าสัญญา active หมดเวลาพอดีก่อนยกเลิก → จ่ายครบตามสัญญาเป็น completed
    if (row.status === "active" && row.endsAt && row.endsAt.getTime() <= now) {
      return toView(await settleContractTx(tx, row, now));
    }

    const [updated] = await tx
      .update(guardContracts)
      .set({ status: "cancelled", endedAt: new Date(now) })
      .where(eq(guardContracts.id, row.id))
      .returning();

    if (row.wage > 0) {
      if (row.status === "active" && input.actorId === row.employerId && row.startsAt && row.endsAt) {
        const totalMs = Math.max(1, row.endsAt.getTime() - row.startsAt.getTime());
        const elapsedMs = Math.max(0, Math.min(totalMs, now - row.startsAt.getTime()));
        const guardShare = Math.floor((row.wage * elapsedMs) / totalMs);
        const refund = row.wage - guardShare;
        if (guardShare > 0) {
          await changeCash(tx, {
            playerId: row.guardId,
            delta: guardShare,
            reason: "contracts.payout",
            refType: "guard_contract",
            refId: String(row.id),
            idempotencyKey: `contract:cancel-payout:${row.id}`,
          });
        }
        if (refund > 0) {
          await changeCash(tx, {
            playerId: row.employerId,
            delta: refund,
            reason: "contracts.refund",
            refType: "guard_contract",
            refId: String(row.id),
            idempotencyKey: `contract:cancel-refund:${row.id}`,
          });
        }
      } else {
        await changeCash(tx, {
          playerId: row.employerId,
          delta: row.wage,
          reason: "contracts.refund",
          refType: "guard_contract",
          refId: String(row.id),
          idempotencyKey: `contract:refund:${row.id}`,
        });
      }
    }

    return toView(updated!);
  });
}

async function settleContractTx(
  tx: Parameters<Parameters<typeof withTx>[1]>[0],
  row: typeof guardContracts.$inferSelect,
  now: number,
): Promise<typeof guardContracts.$inferSelect> {
  const [updated] = await tx
    .update(guardContracts)
    .set({ status: "completed", endedAt: row.endsAt ?? new Date(now) })
    .where(and(eq(guardContracts.id, row.id), eq(guardContracts.status, "active")))
    .returning();
  if (!updated) return row;

  if (row.wage > 0) {
    await changeCash(tx, {
      playerId: row.guardId,
      delta: row.wage,
      reason: "contracts.payout",
      refType: "guard_contract",
      refId: String(row.id),
      idempotencyKey: `contract:payout:${row.id}`,
    });
  }
  return updated;
}

/**
 * ปิดสัญญาที่หมดอายุแล้วทั้งหมดและจ่ายเงิน Escrow ให้บอดี้การ์ด
 */
export async function settleExpiredGuardContracts(db: Database, now = Date.now()): Promise<number> {
  return withTx(db, async (tx) => {
    const expired = await tx
      .select()
      .from(guardContracts)
      .where(and(eq(guardContracts.status, "active"), lte(guardContracts.endsAt, new Date(now))))
      .for("update");
    for (const row of expired) {
      await settleContractTx(tx, row, now);
    }
    return expired.length;
  });
}

/**
 * คืนรายชื่อ `employerId` ทั้งหมดที่ `guardId` มีสัญญาจ้างเฝ้าฟาร์มที่ยังใช้งานได้ ณ `now`
 * ตรวจ `startsAt <= now < endsAt` เสมอ — สัญญาที่หมดอายุหรือถูกยกเลิกหมดสิทธิ์ทันทีแม้ยังไม่ได้ run sweep
 */
export async function activeEmployersForGuard(db: Database, guardId: number, now = Date.now()): Promise<number[]> {
  const at = new Date(now);
  const rows = await db
    .select({ employerId: guardContracts.employerId })
    .from(guardContracts)
    .where(
      and(
        eq(guardContracts.guardId, guardId),
        eq(guardContracts.status, "active"),
        lte(guardContracts.startsAt, at),
        gt(guardContracts.endsAt, at),
      ),
    );
  return [...new Set(rows.map((r) => r.employerId))];
}

/**
 * ดูรายการสัญญาจ้างทั้งหมดที่ผู้เล่นเกี่ยวข้อง (ทั้งในฐานะนายจ้างและบอดี้การ์ด)
 */
export async function listGuardContracts(db: Database, playerId: number, now = Date.now()): Promise<GuardContractView[]> {
  await settleExpiredGuardContracts(db, now);
  const rows = await db
    .select()
    .from(guardContracts)
    .where(or(eq(guardContracts.employerId, playerId), eq(guardContracts.guardId, playerId)))
    .orderBy(desc(guardContracts.id));
  return rows.map(toView);
}
