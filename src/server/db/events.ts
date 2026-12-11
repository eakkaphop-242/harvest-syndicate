import { and, eq, gt, sql } from "drizzle-orm";
import { playerEvents, theftEvents } from "./schema/index.js";
import type { Database, Tx } from "./types.js";

export type PlayerEventKind = "bin.sold" | "bill.paid" | "bill.lateFee" | "bill.seized" | "bill.warn";

export async function recordEvent(tx: Tx | Database, e: { playerId: number; kind: PlayerEventKind; amount?: number; payload?: unknown; at?: Date }) {
  await tx.insert(playerEvents).values({ playerId: e.playerId, kind: e.kind, amount: e.amount ?? 0, payload: e.payload ?? null, createdAt: e.at });
}

export interface AbsenceSummary {
  since: string;
  /** ขายผ่าน Bin ได้รวม */
  binIncome: number;
  binSales: number;
  /** บิลที่หัก (Auto-Pay) */
  billsPaid: number;
  billsPaidCount: number;
  lateFees: number;
  /** มูลค่าที่ถูกยึด + รายการ */
  seizedValue: number;
  seized: unknown[];
  /** ป้ายเตือนผ่อนผันใกล้หมด (ล่าสุด) */
  warning: unknown | null;
  /** ถูกขโมยตอนไม่อยู่ */
  theft: { crop: { times: number; qty: number; value: number }; shippingBin: { times: number; qty: number; value: number } };
}

/** สรุปเหตุการณ์ตั้งแต่ `since` (ปกติ = players.last_seen_at) ให้ client แสดงตอนล็อกอิน — UI รอ FE */
export async function absenceSummary(db: Database | Tx, playerId: number, since: Date): Promise<AbsenceSummary> {
  const evs = await db.select().from(playerEvents)
    .where(and(eq(playerEvents.playerId, playerId), gt(playerEvents.createdAt, since)))
    .orderBy(playerEvents.id);
  const of = (k: PlayerEventKind) => evs.filter((e) => e.kind === k);
  const sum = (k: PlayerEventKind) => of(k).reduce((a, e) => a + Math.abs(e.amount), 0);
  const thefts = await db.select({
    target: theftEvents.target,
    times: sql<number>`count(*)::int`,
    qty: sql<number>`coalesce(sum(${theftEvents.qty}), 0)::int`,
    value: sql<number>`coalesce(sum(${theftEvents.value}), 0)::bigint`,
  }).from(theftEvents)
    .where(and(eq(theftEvents.victimId, playerId), eq(theftEvents.outcome, "success"), gt(theftEvents.createdAt, since)))
    .groupBy(theftEvents.target);
  const t = (target: "crop" | "shippingBin") => {
    const r = thefts.find((x) => x.target === target);
    return { times: Number(r?.times ?? 0), qty: Number(r?.qty ?? 0), value: Number(r?.value ?? 0) };
  };
  return {
    since: since.toISOString(),
    binIncome: sum("bin.sold"),
    binSales: of("bin.sold").length,
    billsPaid: sum("bill.paid"),
    billsPaidCount: of("bill.paid").length,
    lateFees: sum("bill.lateFee"),
    seizedValue: sum("bill.seized"),
    seized: of("bill.seized").map((e) => e.payload),
    warning: of("bill.warn").at(-1)?.payload ?? null,
    theft: { crop: t("crop"), shippingBin: t("shippingBin") },
  };
}
