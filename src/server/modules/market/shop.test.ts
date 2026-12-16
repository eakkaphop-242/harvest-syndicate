import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { BALANCE } from "../../../shared/balance-config.js";
import { addToBackpack, backpackSlots } from "../../../shared/inventory.js";
import { marketMultiplier, sellQuote } from "../../../shared/market.js";
import { GameError } from "../../core/errors.js";
import { changeCash } from "../../db/ledger.js";
import { createMemoryDb } from "../../db/memory-db.js";
import { inventoryItems, marketItems, players } from "../../db/schema/index.js";
import { withTx } from "../../db/tx.js";
import type { Database, Tx } from "../../db/types.js";
import { buySeed, getShopCatalog, sellCrop } from "./shop.js";

const NOW = Date.parse("2026-12-16T05:00:00Z");
let db: Database;
let close: () => Promise<void>;
let pid: number;

beforeAll(async () => ({ db, close } = await createMemoryDb()), 30_000);
afterAll(() => close());
beforeEach(async () => {
  await db.delete(marketItems);
  await db.delete(players);
  [{ id: pid }] = await db.insert(players).values({ name: "mint-tester" }).returning({ id: players.id });
  await withTx(db, (tx) => changeCash(tx, { playerId: pid, delta: 200, reason: "test.grant" }));
});

const putInBackpack = async (
  tx: Tx,
  playerId: number,
  item: { itemId: string; star: 1 | 2 | 3 | 4 | 5 | null; rotten: boolean; count: number; agedHours: number },
  now: number,
) => {
  const rows = await tx
    .select()
    .from(inventoryItems)
    .where(and(eq(inventoryItems.playerId, playerId), eq(inventoryItems.container, "backpack")));
  const slots = Array.from({ length: backpackSlots(0) }, (_, i) => {
    const r = rows.find((x) => x.slot === i);
    return r ? { itemId: r.itemId, star: r.star as 1 | 2 | 3 | 4 | 5 | null, rotten: r.rotten, count: r.qty, agedHours: r.agedSeconds / 3600 } : null;
  });
  const res = addToBackpack(slots, item, 0);
  if (res.overflow) throw new GameError("farm.backpack_full");
  await tx.delete(inventoryItems).where(and(eq(inventoryItems.playerId, playerId), eq(inventoryItems.container, "backpack")));
  const inserts = res.slots
    .map((s, slot) =>
      s
        ? {
            playerId,
            container: "backpack" as const,
            slot,
            itemId: s.itemId,
            star: s.star,
            rotten: s.rotten,
            qty: s.count,
            agedSeconds: Math.round(s.agedHours * 3600),
            agedAt: new Date(now),
            movedAt: new Date(now),
          }
        : null,
    )
    .filter((x): x is NonNullable<typeof x> => x != null);
  if (inserts.length) await tx.insert(inventoryItems).values(inserts);
};

const deps = (season: "spring" | "summer" | "autumn" | "winter" = "spring") => ({
  seasonAt: () => season,
  putInBackpack,
});

describe("Mint Seed Shop & Direct Market Selling", () => {
  it("lists 4 seasonal seeds and live market multipliers", async () => {
    await db.insert(marketItems).values({
      itemId: "fish.silver-barb",
      supplyS: 1,
      updatedAt: new Date(NOW),
    });
    const catalog = await getShopCatalog(db, "spring", NOW);
    expect(catalog.season).toBe("spring");
    expect(catalog.seeds).toHaveLength(4);
    expect(catalog.seeds[0]!.itemId).toBe("seed.spring.fast");
    expect(catalog.seeds[0]!.seedPrice).toBe(BALANCE.crops.slots.fast.seedPrice);
    expect(catalog.marketMultipliers["crop.spring.fast"]).toBe(1);
    const expectedFishMultiplier = Number(marketMultiplier(1, "wildAndFish").toFixed(4));
    expect(catalog.marketMultipliers["fish.silver-barb"]).toBe(expectedFishMultiplier);
    expect(catalog.marketMultipliers["fish.silver-barb"]).not.toBe(
      Number(marketMultiplier(1, "cropAndLivestock").toFixed(4)),
    );
  });

  it("buys in-season seeds, deducts cash via ledger, and adds to backpack", async () => {
    const res = await buySeed(db, deps("spring"), { playerId: pid, itemId: "seed.spring.fast", qty: 5 }, NOW);
    expect(res.totalCost).toBe(50);
    expect(res.coins).toBe(150);

    const bag = await db
      .select()
      .from(inventoryItems)
      .where(and(eq(inventoryItems.playerId, pid), eq(inventoryItems.container, "backpack")));
    expect(bag).toHaveLength(1);
    expect(bag[0]!.itemId).toBe("seed.spring.fast");
    expect(bag[0]!.qty).toBe(5);
  });

  it("rejects out-of-season seeds and insufficient funds", async () => {
    await expect(
      buySeed(db, deps("spring"), { playerId: pid, itemId: "seed.winter.fast", qty: 1 }, NOW),
    ).rejects.toThrow("farm.wrong_season");

    await expect(
      buySeed(db, deps("spring"), { playerId: pid, itemId: "seed.spring.long", qty: 2 }, NOW),
    ).rejects.toThrow("ledger.insufficient_funds");
  });

  it("sells fresh crops at live market price and rejects rotten crops", async () => {
    await db.insert(inventoryItems).values([
      {
        playerId: pid,
        container: "backpack",
        slot: 0,
        itemId: "crop.spring.fast",
        star: 3,
        rotten: false,
        qty: 4,
        agedSeconds: 0,
        agedAt: new Date(NOW),
        movedAt: new Date(NOW),
      },
      {
        playerId: pid,
        container: "backpack",
        slot: 1,
        itemId: "crop.spring.fast",
        star: 1,
        rotten: true,
        qty: 2,
        agedSeconds: 0,
        agedAt: new Date(NOW),
        movedAt: new Date(NOW),
      },
    ]);

    const expected = sellQuote(
      BALANCE.crops.slots.fast.sellPrice * BALANCE.crops.starPriceMultiplier[2]!,
      0,
      4,
      "cropAndLivestock",
    ).total;

    const sold = await sellCrop(db, deps("spring"), { playerId: pid, slot: 0, itemId: "crop.spring.fast", qty: 4 }, NOW);
    expect(sold.earned).toBe(expected);
    expect(sold.coins).toBe(200 + expected);

    await expect(
      sellCrop(db, deps("spring"), { playerId: pid, slot: 1, itemId: "crop.spring.fast", qty: 1 }, NOW),
    ).rejects.toThrow("inventory.wrong_store");
  });

  it("sells fish using the approved base price and wild/fish market depth", async () => {
    await db.insert(marketItems).values({
      itemId: "fish.silver-barb",
      supplyS: 1,
      updatedAt: new Date(NOW),
    });
    await db.insert(inventoryItems).values({
      playerId: pid,
      container: "backpack",
      slot: 0,
      itemId: "fish.silver-barb",
      star: null,
      rotten: false,
      qty: 4,
      agedSeconds: 0,
      agedAt: new Date(NOW),
      movedAt: new Date(NOW),
    });

    const expected = sellQuote(3, 1, 4, "wildAndFish");
    const sold = await sellCrop(db, deps("spring"), { playerId: pid, slot: 0, itemId: "fish.silver-barb", qty: 4 }, NOW);

    expect(sold.earned).toBe(expected.total);
    expect(sold.multiplier).toBe(Number(marketMultiplier(expected.newSupplyS, "wildAndFish").toFixed(4)));
    expect(sold.multiplier).not.toBe(Number(marketMultiplier(expected.newSupplyS, "cropAndLivestock").toFixed(4)));
  });
});
