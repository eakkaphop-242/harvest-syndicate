import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createMemoryDb } from "../../db/memory-db.js";
import { farmPlots, inventoryItems, players } from "../../db/schema/index.js";
import type { Database } from "../../db/types.js";
import { eatCropFromBackpack, expandLand, getUpgradesState, listZoneLandLevels, upgradeTool } from "./service.js";

describe("upgrades module (tools & B6 land expansion)", () => {
  let db: Database;
  let close: () => Promise<void>;
  let playerId: number;

  beforeAll(async () => {
    const mem = await createMemoryDb();
    db = mem.db;
    close = mem.close;

    const [p] = await db.insert(players).values({ name: "UpgradeTester", cash: 5000 }).returning();
    playerId = p!.id;
    await db.insert(farmPlots).values({ zone: "farm-lane-1", plot: "1", ownerId: playerId, landLevel: 1 });
    await db.insert(inventoryItems).values([
      { playerId, container: "backpack", slot: 0, itemId: "tool.hoe.wood", qty: 1 },
      { playerId, container: "backpack", slot: 1, itemId: "tool.wateringCan.wood", qty: 1 },
    ]);
  });

  afterAll(async () => {
    await close();
  });

  it("reads initial tools and B6 land state", async () => {
    const state = await getUpgradesState(db, playerId);
    expect(state.cash).toBe(5000);
    const hoe = state.tools.find((t) => t.kind === "hoe");
    expect(hoe?.owned).toBe(true);
    expect(hoe?.currentTier).toBe("wood");
    expect(hoe?.nextTier).toBe("copper");
    expect(hoe?.nextPrice).toBe(500);
    expect(state.land?.level).toBe(1);
    expect(state.land?.nextPrice).toBe(3000);
  });

  it("upgrades a tool in-place and deducts cash via ledger", async () => {
    const res = await upgradeTool(db, playerId, "hoe");
    expect(res.fromTier).toBe("wood");
    expect(res.toTier).toBe("copper");
    expect(res.itemId).toBe("tool.hoe.copper");
    expect(res.balance).toBe(4500);

    const rows = await db.select().from(inventoryItems).where(eq(inventoryItems.playerId, playerId));
    expect(rows.some((r) => r.itemId === "tool.hoe.copper")).toBe(true);
    expect(rows.some((r) => r.itemId === "tool.hoe.wood")).toBe(false);
  });

  it("expands farm plot land level B6 and lists zone land levels", async () => {
    const res = await expandLand(db, playerId);
    expect(res.level).toBe(2);
    expect(res.price).toBe(3000);
    expect(res.balance).toBe(1500);

    const levels = await listZoneLandLevels(db, "farm-lane-1");
    expect(levels["1"]).toBe(2);
  });

  it("rejects land expansion when cash is insufficient", async () => {
    await expect(expandLand(db, playerId)).rejects.toThrow("ledger.insufficient_funds");
  });

  it("eats a fresh crop from backpack to restore stamina", async () => {
    const now = Date.now();
    await db.update(players).set({ stamina: 50, staminaAt: new Date(now) }).where(eq(players.id, playerId));
    await db.insert(inventoryItems).values({
      playerId,
      container: "backpack",
      slot: 5,
      itemId: "crop.spring.fast",
      qty: 2,
      star: 3,
      rotten: false,
    });
    const res = await eatCropFromBackpack(db, playerId, 5, now);
    expect(res.restored).toBe(18);
    expect(res.stamina).toBe(68);
  });
});
