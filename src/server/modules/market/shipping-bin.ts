import { and, eq, inArray, lte } from "drizzle-orm";
import { BALANCE } from "../../../shared/balance-config.js";
import { baseSellPrice, starMultiplier } from "../../../shared/items.js";
import { freshView } from "../../../shared/spoilage.js";
import type { Job } from "../../core/scheduler.js";
import { recordEvent } from "../../db/events.js";
import { changeCash } from "../../db/ledger.js";
import { inventoryItems } from "../../db/schema/index.js";
import type { Tx } from "../../db/types.js";
import { BIN_PERIOD_MS, GAME_DAY_MS, type Season } from "../world/clock.js";

type BinRow = typeof inventoryItems.$inferSelect;

/**
 * ราคาต่อชิ้นของของใน Bin ณ รอบตัด (ก่อนหักค่าสะดวก) — null = ขายไม่ได้ (ปล่อยไว้ใน Bin)
 * `row.star` / `row.rotten` = หลังคิดความสดแล้ว (#53)
 * ตัวคูณตลาด (slippage/ฟื้นตัว C1) มาจาก #82 — ระหว่างรอใช้ `marketRatio` = 1
 */
export type BinPricer = (row: BinRow, ctx: { season: Season; marketRatio: (itemId: string) => number }) => number | null;

export const defaultBinPricer: BinPricer = (row, ctx) => {
  if (row.rotten) return null;
  const base = baseSellPrice(row.itemId);
  if (base == null) return null;
  const winter = ctx.season === "winter" ? BALANCE.crops.winterSellMultiplier : 1;
  return base * starMultiplier(row.star) * winter * ctx.marketRatio(row.itemId);
};

export interface BinDeps {
  pricer?: BinPricer;
  /** ฤดู ณ เวลาหนึ่ง (จาก world) */
  seasonAt: (t: number) => Season;
  /** ตัวคูณราคาตลาด — #82 */
  marketRatio?: (itemId: string) => number;
}

/** ตัดรอบ Bin 1 งวด: ของที่ค้างครบ minDwell → ขาย → เงินเข้าผ่าน ledger (กันซ้ำด้วย period) → ลบของ → บันทึกเหตุการณ์ */
export async function cutShippingBin(tx: Tx, period: number, cutoffAt: Date, deps: BinDeps) {
  const pricer = deps.pricer ?? defaultBinPricer;
  const marketRatio = deps.marketRatio ?? (() => 1);
  const season = deps.seasonAt(cutoffAt.getTime());
  const dwellUntil = new Date(cutoffAt.getTime() - BALANCE.shippingBin.minDwellGameDays * GAME_DAY_MS);
  const rows = await tx.select().from(inventoryItems)
    .where(and(eq(inventoryItems.container, "shippingBin"), lte(inventoryItems.movedAt, dwellUntil)))
    .orderBy(inventoryItems.playerId, inventoryItems.id)
    .for("update");

  const byPlayer = new Map<number, { ids: number[]; gross: number; items: { itemId: string; star: number | null; qty: number; value: number }[] }>();
  for (const row of rows) {
    // ความสด ณ เวลาตัดรอบ (ไม่ใช่เวลาที่ job ทำงานจริง — server ปิดนานแล้วไล่งวดย้อนหลังได้ราคาเท่าเดิม)
    const { star, rotten } = freshView(row, "shippingBin", cutoffAt.getTime());
    const r = { ...row, star, rotten };
    const unit = pricer(r, { season, marketRatio });
    if (unit == null) continue;
    const value = Math.floor(unit * r.qty);
    const p = byPlayer.get(r.playerId) ?? { ids: [], gross: 0, items: [] };
    p.ids.push(r.id);
    p.gross += value;
    p.items.push({ itemId: r.itemId, star: r.star, qty: r.qty, value });
    byPlayer.set(r.playerId, p);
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
