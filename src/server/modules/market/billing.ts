import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { baseSellPrice, starMultiplier } from "../../../shared/items.js";
import { freshView, freshnessValueRatio } from "../../../shared/spoilage.js";
import type { Job } from "../../core/scheduler.js";
import { recordEvent } from "../../db/events.js";
import { changeCash } from "../../db/ledger.js";
import { bills, inventoryItems, players } from "../../db/schema/index.js";
import type { Tx } from "../../db/types.js";
import { BILL_PERIOD_MS } from "../world/clock.js";

/**
 * กติกาบิล = ฟังก์ชันล้วนจาก #80 (`src/shared/billing.ts` — หมวด A ทีมทำ) ตามสัญญาใน issue #80
 * job นี้แค่ "ลงมือ" ตามผลของกติกา: เขียนเงินผ่าน ledger, ลบของที่ยึด, บันทึกเหตุการณ์
 */
export interface Bill { issuedAtMs: number; amount: number; paidAtMs?: number }
export interface BillStatus { phase: "paid" | "grace" | "late"; lateFee: number; graceLeftHours: number; warn: boolean }
export interface SiloAsset { id: number; itemId: string; marketValue: number; freshnessRatio: number }
export interface SeizurePlan {
  take: { cash: number; silo: { id: number; value: number }[]; livestock: { id: string; value: number }[]; extraPlots: { id: string; value: number }[] };
  remainingDebt: number;
}
export interface BillingRules {
  billStatus(b: Bill, nowMs: number): BillStatus;
  autoPay(cash: number, dueBills: Bill[]): { paid: Bill[]; cashLeft: number };
  planSeizure(debt: number, assets: { cash: number; silo: SiloAsset[]; livestock: { id: string; value: number }[]; extraPlots: { id: string; value: number }[] }): SeizurePlan;
}

/** ใช้จนกว่า #80 merge — ถ้ามีบิลจริงจะพังพร้อมบอกเหตุ (ตอนนี้ยังไม่มีระบบไหนออกบิล) */
export const pendingBillingRules: BillingRules = new Proxy({} as BillingRules, {
  get: () => () => { throw new Error("กติกาบิลยังไม่มี — รอ #80 (src/shared/billing.ts)"); },
});

/** ออกบิล 1 ใบ (กันซ้ำด้วย idempotencyKey) — ให้โมดูลอื่นเรียก เช่น ค่าไฟตู้เย็น/Upkeep/ภาษี */
export async function issueBill(tx: Tx, b: { playerId: number; kind: string; amount: number; issuedAt: Date; idempotencyKey: string }) {
  if (!Number.isSafeInteger(b.amount) || b.amount <= 0) throw new Error("issueBill: amount must be a positive integer");
  const [row] = await tx.insert(bills).values(b).onConflictDoNothing().returning({ id: bills.id });
  return row?.id ?? null;
}

export interface BillingDeps {
  rules: BillingRules;
  /** ราคาของใน Silo ทั้งกอง ณ เวลายึด (ms) — null = ไม่ยึดกองนี้ (ขายไม่ได้/เน่าแล้ว) */
  siloValue: (row: typeof inventoryItems.$inferSelect, at: number) => { marketValue: number; freshnessRatio: number } | null;
}

const owed = (b: typeof bills.$inferSelect) => b.amount + b.lateFee - b.seized;

/** รอบบิล 1 งวด (ตัดรอบ 04:00): ค่าปรับ → Auto-Pay → เตือน → ยึดหลังหมดผ่อนผัน */
export async function runBilling(tx: Tx, period: number, at: Date, deps: BillingDeps) {
  const now = at.getTime();
  const unpaid = await tx.select().from(bills).where(isNull(bills.paidAt)).orderBy(asc(bills.playerId), asc(bills.issuedAt), asc(bills.id)).for("update");
  const byPlayer = new Map<number, (typeof unpaid)[number][]>();
  for (const b of unpaid) byPlayer.set(b.playerId, [...(byPlayer.get(b.playerId) ?? []), b]);
  const report: { playerId: number; paid: number[]; lateFee: number; seized: number; warn: boolean }[] = [];

  for (const [playerId, list] of byPlayer) {
    const r = { playerId, paid: [] as number[], lateFee: 0, seized: 0, warn: false };

    // 1) ค่าปรับ (กติกา #80 คำนวณยอดสะสม ณ เวลานี้)
    const status = new Map<number, BillStatus>();
    for (const b of list) {
      const s = deps.rules.billStatus({ issuedAtMs: b.issuedAt.getTime(), amount: b.amount }, now);
      status.set(b.id, s);
      if (s.lateFee > b.lateFee) {
        const add = s.lateFee - b.lateFee;
        await tx.update(bills).set({ lateFee: s.lateFee }).where(eq(bills.id, b.id));
        await recordEvent(tx, { playerId, kind: "bill.lateFee", amount: -add, payload: { billId: b.id, kind: b.kind }, at });
        b.lateFee = s.lateFee;
        r.lateFee += add;
      }
    }

    // 2) Auto-Pay ทั้งใบ เก่าก่อน
    const [{ cash }] = (await tx.select({ cash: players.cash }).from(players).where(eq(players.id, playerId)).for("update")) as [{ cash: number }];
    const asBill = (b: typeof bills.$inferSelect): Bill => ({ issuedAtMs: b.issuedAt.getTime(), amount: owed(b) });
    const due = list.map(asBill);
    const { paid } = deps.rules.autoPay(cash, due);
    for (const p of paid) {
      const b = list[due.indexOf(p)]!;
      await changeCash(tx, { playerId, delta: -owed(b), reason: "market.billing", refType: "bill", refId: String(b.id), idempotencyKey: `bill:${b.id}:pay` });
      await tx.update(bills).set({ paidAt: at }).where(eq(bills.id, b.id));
      await recordEvent(tx, { playerId, kind: "bill.paid", amount: -owed(b), payload: { billId: b.id, kind: b.kind }, at });
      r.paid.push(b.id);
    }
    const left = list.filter((b) => !r.paid.includes(b.id));

    // 3) เตือนผ่อนผันใกล้หมด
    const warnBill = left.find((b) => status.get(b.id)?.warn);
    if (warnBill) {
      r.warn = true;
      await recordEvent(tx, { playerId, kind: "bill.warn", payload: { billId: warnBill.id, graceLeftHours: status.get(warnBill.id)!.graceLeftHours }, at });
    }

    // 4) ยึด เฉพาะบิลที่เลยผ่อนผัน · ยึดเท่ายอดค้าง (ลำดับ/ส่วนลดอยู่ในกติกา #80)
    const late = left.filter((b) => status.get(b.id)?.phase === "late");
    const debt = late.reduce((a, b) => a + owed(b), 0);
    if (debt > 0) {
      const [{ cash: cashNow }] = (await tx.select({ cash: players.cash }).from(players).where(eq(players.id, playerId))) as [{ cash: number }];
      const siloRows = await tx.select().from(inventoryItems).where(and(eq(inventoryItems.playerId, playerId), eq(inventoryItems.container, "silo"))).for("update");
      const silo: SiloAsset[] = siloRows.flatMap((row) => {
        const v = deps.siloValue(row, now);
        return v ? [{ id: row.id, itemId: row.itemId, ...v }] : [];
      });
      // ปศุสัตว์/แปลงเสริม ยังไม่มีใน Demo → ส่งว่าง
      const plan = deps.rules.planSeizure(debt, { cash: cashNow, silo, livestock: [], extraPlots: [] });
      let taken = 0;
      if (plan.take.cash > 0) {
        await changeCash(tx, { playerId, delta: -plan.take.cash, reason: "market.seizure", refType: "billPeriod", refId: String(period), idempotencyKey: `market.seizure:${period}:${playerId}:cash` });
        taken += plan.take.cash;
      }
      if (plan.take.silo.length) {
        await tx.delete(inventoryItems).where(and(eq(inventoryItems.playerId, playerId), inArray(inventoryItems.id, plan.take.silo.map((s) => s.id))));
        taken += plan.take.silo.reduce((a, s) => a + s.value, 0);
      }
      if (taken > 0) {
        await recordEvent(tx, { playerId, kind: "bill.seized", amount: -taken, payload: { cash: plan.take.cash, silo: plan.take.silo.map((s) => ({ ...s, itemId: siloRows.find((x) => x.id === s.id)?.itemId })) }, at });
        // ปิดหนี้ตามยอดที่ยึด เก่าก่อน
        let rest = taken;
        for (const b of late) {
          if (rest <= 0) break;
          const use = Math.min(rest, owed(b));
          rest -= use;
          const fully = use === owed(b);
          await tx.update(bills).set({ seized: b.seized + use, ...(fully ? { paidAt: at } : {}) }).where(eq(bills.id, b.id));
        }
        r.seized = taken;
      }
    }
    report.push(r);
  }
  return report;
}

/** ราคายึดของใน Silo = ราคาตามดาวเดิม × ตัวคูณความสด (ส่วนลด 25% อยู่ในกติกา #80) · เน่า = มูลค่า 0 ไม่ยึด */
export const siloValue: BillingDeps["siloValue"] = (row, at) => {
  const base = baseSellPrice(row.itemId), freshnessRatio = freshnessValueRatio(freshView(row, "silo", at).stage);
  return base == null || freshnessRatio === 0 ? null : { marketValue: Math.floor(base * starMultiplier(row.star)) * row.qty, freshnessRatio };
};

export const billingJob = (deps: BillingDeps): Job => ({
  name: "market.billing",
  periodMs: BILL_PERIOD_MS,
  run: async (tx, period, at) => void (await runBilling(tx, period, at, deps)),
});

