import { and, asc, eq, inArray } from "drizzle-orm";
import { BALANCE } from "../../../shared/balance-config.js";
import { CROPS } from "../../../shared/crops.js";
import { baseSellPrice, parseCropItem, parseFishItem, seedItemId, starMultiplier } from "../../../shared/items.js";
import { marketMultiplier, recover, sellQuote } from "../../../shared/market.js";
import { freshView } from "../../../shared/spoilage.js";
import { GameError } from "../../core/errors.js";
import { changeCash } from "../../db/ledger.js";
import { inventoryItems, marketItems, players } from "../../db/schema/index.js";
import { withTx } from "../../db/tx.js";
import type { Database, Tx } from "../../db/types.js";
import type { Farm } from "../farm/service.js";
import { GAME_DAY_MS, type Season } from "../world/clock.js";

export interface ShopDeps {
  seasonAt: (t: number) => Season;
  putInBackpack: Farm["putInBackpack"];
}

export interface ShopSeedOffer {
  itemId: string;
  cropId: string;
  nameTh: string;
  nameEn: string;
  season: Season;
  slot: keyof typeof BALANCE.crops.slots;
  seedPrice: number;
  baseSellPrice: number;
  growRealMinutes: number;
  regrowRealMinutes: number | null;
  yieldPerHarvest: number;
}

export interface ShopCatalog {
  season: Season;
  winterSellMultiplier: number;
  seeds: ShopSeedOffer[];
  /** ตัวคูณราคาตลาดปัจจุบันของผลผลิตและปลา หลังฟื้นตัวตามเวลา */
  marketMultipliers: Record<string, number>;
}

/** รายการเมล็ดพันธุ์ฤดูปัจจุบัน + ตัวคูณตลาดปัจจุบันของผลผลิตและปลา */
export async function getShopCatalog(db: Database, season: Season, now: number): Promise<ShopCatalog> {
  const allMarketItemIds = [...CROPS.map((c) => c.id), ...Object.keys(BALANCE.fish.baseSellPrice)];
  const marketRows = await db.select().from(marketItems).where(inArray(marketItems.itemId, allMarketItemIds));
  const supplyByItem = new Map<string, number>();
  for (const row of marketRows) {
    const elapsedGameDays = Math.max(0, (now - row.updatedAt.getTime()) / GAME_DAY_MS);
    supplyByItem.set(row.itemId, recover(row.supplyS, elapsedGameDays));
  }

  const marketMultipliers: Record<string, number> = {};
  for (const crop of CROPS) {
    const s = supplyByItem.get(crop.id) ?? 0;
    marketMultipliers[crop.id] = Number(marketMultiplier(s, "cropAndLivestock").toFixed(4));
  }
  for (const itemId of Object.keys(BALANCE.fish.baseSellPrice)) {
    const s = supplyByItem.get(itemId) ?? 0;
    marketMultipliers[itemId] = Number(marketMultiplier(s, "wildAndFish").toFixed(4));
  }

  const seeds: ShopSeedOffer[] = CROPS.filter((c) => c.season === season).map((c) => {
    const cfg = BALANCE.crops.slots[c.slot];
    return {
      itemId: seedItemId(c.season, c.slot),
      cropId: c.id,
      nameTh: c.nameTh,
      nameEn: c.nameEn,
      season: c.season,
      slot: c.slot,
      seedPrice: cfg.seedPrice,
      baseSellPrice: cfg.sellPrice,
      growRealMinutes: cfg.growRealMinutes,
      regrowRealMinutes: "regrowRealMinutes" in cfg ? cfg.regrowRealMinutes : null,
      yieldPerHarvest: "yieldPerHarvest" in cfg ? cfg.yieldPerHarvest : 1,
    };
  });

  return {
    season,
    winterSellMultiplier: season === "winter" ? BALANCE.crops.winterSellMultiplier : 1,
    seeds,
    marketMultipliers,
  };
}

/** ซื้อเมล็ดพันธุ์ฤดูปัจจุบันจากร้านมิ้นท์ — หักเงินผ่าน ledger + ใส่กระเป๋าใน Tx เดียวกัน */
export async function buySeed(
  db: Database,
  deps: ShopDeps,
  input: { playerId: number; itemId: string; qty: number },
  now: number,
) {
  if (!Number.isSafeInteger(input.qty) || input.qty < 1 || input.qty > 99) {
    throw new GameError("invalid_payload");
  }
  const parsed = parseCropItem(input.itemId);
  const season = deps.seasonAt(now);
  if (!parsed || parsed.kind !== "seed" || parsed.season !== season) {
    throw new GameError("farm.wrong_season");
  }
  const unitPrice = BALANCE.crops.slots[parsed.slot].seedPrice;
  const totalCost = unitPrice * input.qty;

  return withTx(db, async (tx: Tx) => {
    const cash = await changeCash(tx, {
      playerId: input.playerId,
      delta: -totalCost,
      reason: "market.buySeed",
      refType: "seed",
      refId: input.itemId,
    });
    await deps.putInBackpack(
      tx,
      input.playerId,
      { itemId: input.itemId, star: null, rotten: false, count: input.qty, agedHours: 0 },
      now,
    );
    return {
      coins: cash.balance,
      totalCost,
      itemId: input.itemId,
      qty: input.qty,
    };
  });
}

/** ขายของสดจากกระเป๋าให้ร้านมิ้นท์โดยตรง — คิดความสด/ดาว/ฤดูหนาว/ราคาตลาด (ไม่มีค่าบริการ Shipping Bin) */
export async function sellCrop(
  db: Database,
  deps: ShopDeps,
  input: { playerId: number; slot: number; itemId: string; qty: number },
  now: number,
) {
  if (!Number.isSafeInteger(input.slot) || input.slot < 0 || !Number.isSafeInteger(input.qty) || input.qty < 1 || input.qty > 999) {
    throw new GameError("invalid_payload");
  }
  const season = deps.seasonAt(now);

  return withTx(db, async (tx: Tx) => {
    const bag = await tx
      .select()
      .from(inventoryItems)
      .where(and(eq(inventoryItems.playerId, input.playerId), eq(inventoryItems.container, "backpack")))
      .orderBy(asc(inventoryItems.slot))
      .for("update");

    const row = bag.find((r) => r.slot === input.slot && r.itemId === input.itemId && r.qty >= input.qty);
    if (!row) throw new GameError("farm.no_item");

    const fresh = freshView(row, "backpack", now);
    if (fresh.rotten) throw new GameError("inventory.wrong_store");

    const base = baseSellPrice(row.itemId);
    if (base == null) throw new GameError("inventory.wrong_store");

    const winter = season === "winter" ? BALANCE.crops.winterSellMultiplier : 1;
    const baseUnit = base * starMultiplier(fresh.star) * winter;

    const nowDate = new Date(now);
    const category = parseFishItem(row.itemId) ? "wildAndFish" : "cropAndLivestock";
    await tx.insert(marketItems).values({ itemId: row.itemId, supplyS: 0, updatedAt: nowDate }).onConflictDoNothing();
    const [mRow] = await tx.select().from(marketItems).where(eq(marketItems.itemId, row.itemId)).for("update");
    const elapsedGameDays = mRow ? Math.max(0, (now - mRow.updatedAt.getTime()) / GAME_DAY_MS) : 0;
    const currentS = mRow ? recover(mRow.supplyS, elapsedGameDays) : 0;
    const quote = sellQuote(baseUnit, currentS, input.qty, category);

    await tx
      .update(marketItems)
      .set({ supplyS: quote.newSupplyS, updatedAt: nowDate })
      .where(eq(marketItems.itemId, row.itemId));

    if (input.qty === row.qty) {
      await tx.delete(inventoryItems).where(eq(inventoryItems.id, row.id));
    } else {
      await tx.update(inventoryItems).set({ qty: row.qty - input.qty }).where(eq(inventoryItems.id, row.id));
    }

    let coins: number;
    if (quote.total > 0) {
      const cash = await changeCash(tx, {
        playerId: input.playerId,
        delta: quote.total,
        reason: "market.sellCrop",
        refType: "crop",
        refId: row.itemId,
      });
      coins = cash.balance;
    } else {
      const [p] = await tx.select({ cash: players.cash }).from(players).where(eq(players.id, input.playerId));
      coins = p?.cash ?? 0;
    }

    return {
      coins,
      earned: quote.total,
      itemId: row.itemId,
      qty: input.qty,
      multiplier: Number(marketMultiplier(quote.newSupplyS, category).toFixed(4)),
    };
  });
}
