import { and, eq, inArray, lte } from "drizzle-orm";
import { BALANCE } from "../../../shared/balance-config.js";
import { baseSellPrice, parseFishItem, starMultiplier } from "../../../shared/items.js";
import { recover, sellQuote, type MarketCategory } from "../../../shared/market.js";
import { freshView } from "../../../shared/spoilage.js";
import type { Job } from "../../core/scheduler.js";
import { recordEvent } from "../../db/events.js";
import { changeCash } from "../../db/ledger.js";
import { inventoryItems, marketItems } from "../../db/schema/index.js";
import type { Tx } from "../../db/types.js";
import { BIN_PERIOD_MS, GAME_DAY_MS, type Season } from "../world/clock.js";

type BinRow = typeof inventoryItems.$inferSelect;

/**
 * ราคาฐานต่อชิ้นของของใน Bin ณ รอบตัด (ก่อน slippage/ค่าสะดวก) — null = ขายไม่ได้
 * `row.star` / `row.rotten` = หลังคิดความสดแล้ว (#53)
 */
export type BinPricer = (row: BinRow, ctx: { season: Season }) => { baseUnit: number; category: MarketCategory } | null;

export const defaultBinPricer: BinPricer = (row, ctx) => {
  if (row.rotten) return null;
  const base = baseSellPrice(row.itemId);
  if (base == null) return null;
  const winter = ctx.season === "winter" ? BALANCE.crops.winterSellMultiplier : 1;
  return {
    baseUnit: base * starMultiplier(row.star) * winter,
    category: parseFishItem(row.itemId) ? "wildAndFish" : "cropAndLivestock",
  };
};

export interface BinDeps {
  pricer?: BinPricer;
  /** ฤดู ณ เวลาหนึ่ง (จาก world) */
  seasonAt: (t: number) => Season;
}

/** ตัดรอบ Bin 1 งวด: ของที่ค้างครบ minDwell → ขาย → เงินเข้าผ่าน ledger (กันซ้ำด้วย period) → ลบของ → บันทึกเหตุการณ์ */
export async function cutShippingBin(tx: Tx, period: number, cutoffAt: Date, deps: BinDeps) {
  const pricer = deps.pricer ?? defaultBinPricer;
  const season = deps.seasonAt(cutoffAt.getTime());
  const dwellUntil = new Date(cutoffAt.getTime() - BALANCE.shippingBin.minDwellGameDays * GAME_DAY_MS);
  const rows = await tx.select().from(inventoryItems)
    .where(and(eq(inventoryItems.container, "shippingBin"), lte(inventoryItems.movedAt, dwellUntil)))
    .orderBy(inventoryItems.playerId, inventoryItems.id)
    .for("update");

  const candidates: { row: BinRow; baseUnit: number; category: MarketCategory }[] = [];
  for (const row of rows) {
    // ความสด ณ เวลาตัดรอบ (ไม่ใช่เวลาที่ job ทำงานจริง — server ปิดนานแล้วไล่งวดย้อนหลังได้ราคาเท่าเดิม)
    const { star, rotten } = freshView(row, "shippingBin", cutoffAt.getTime());
    const r = { ...row, star, rotten };
    const price = pricer(r, { season });
    if (price == null) continue;
    candidates.push({ row: r, ...price });
  }

  const itemIds = [...new Set(candidates.map(({ row }) => row.itemId))].sort();
  const supplyByItem = new Map<string, number>();
  if (itemIds.length) {
    await tx.insert(marketItems).values(itemIds.map((itemId) => ({ itemId, supplyS: 0, updatedAt: cutoffAt }))).onConflictDoNothing();
    const marketRows = await tx.select().from(marketItems).where(inArray(marketItems.itemId, itemIds)).orderBy(marketItems.itemId).for("update");
    for (const marketRow of marketRows) {
      const elapsedGameDays = Math.max(0, (cutoffAt.getTime() - marketRow.updatedAt.getTime()) / GAME_DAY_MS);
      supplyByItem.set(marketRow.itemId, recover(marketRow.supplyS, elapsedGameDays));
    }
  }

  const byPlayer = new Map<number, { ids: number[]; gross: number; items: { itemId: string; star: number | null; qty: number; value: number }[] }>();
  for (const { row, baseUnit, category } of candidates) {
    const supplyS = supplyByItem.get(row.itemId) ?? 0;
    const quote = sellQuote(baseUnit, supplyS, row.qty, category);
    supplyByItem.set(row.itemId, quote.newSupplyS);
    const p = byPlayer.get(row.playerId) ?? { ids: [], gross: 0, items: [] };
    p.ids.push(row.id);
    p.gross += quote.total;
    p.items.push({ itemId: row.itemId, star: row.star, qty: row.qty, value: quote.total });
    byPlayer.set(row.playerId, p);
  }
  for (const [itemId, supplyS] of supplyByItem) {
    await tx.update(marketItems).set({ supplyS, updatedAt: cutoffAt }).where(eq(marketItems.itemId, itemId));
  }

  const results: { playerId: number; gross: number; fee: number; net: number }[] = [];
  for (const [playerId, p] of byPlayer) {
    const fee = Math.ceil(p.gross * BALANCE.shippingBin.feeRatio);
    const net = p.gross - fee;
    if (net > 0) {
      await changeCash(tx, {
        playerId, delta: net, reason: "market.shippingBin", refType: "binPeriod", refId: String(period),
        idempotencyKey: `market.shippingBin:${period}:${playerId}`,
      });
    }
    await tx.delete(inventoryItems).where(inArray(inventoryItems.id, p.ids));
    await recordEvent(tx, { playerId, kind: "bin.sold", amount: net, payload: { period, gross: p.gross, fee, items: p.items }, at: cutoffAt });
    results.push({ playerId, gross: p.gross, fee, net });
  }
  return results;
}

export const shippingBinJob = (deps: BinDeps): Job => ({
  name: "market.shippingBin",
  periodMs: BIN_PERIOD_MS,
  run: async (tx, period, at) => void (await cutShippingBin(tx, period, at, deps)),
});
