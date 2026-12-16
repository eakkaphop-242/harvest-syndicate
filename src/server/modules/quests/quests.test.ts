import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { addToBackpack, backpackSlots } from "../../../shared/inventory.js";
import { GameError } from "../../core/errors.js";
import { createMemoryDb } from "../../db/memory-db.js";
import { inventoryItems, npcAffinity, playerQuests, playerSkills, players } from "../../db/schema/index.js";
import type { Database, Tx } from "../../db/types.js";
import { deliverQuest, listQuestsAndAffinity, talkToNpc } from "./service.js";
import { addFarmingXp, getCachedFarmingProgress, getFarmingSkill } from "./skills.js";

const NOW = Date.parse("2026-12-16T08:00:00Z");
let db: Database;
let close: () => Promise<void>;
let pid: number;

beforeAll(async () => ({ db, close } = await createMemoryDb()), 30_000);
afterAll(() => close());
beforeEach(async () => {
  await db.delete(playerQuests);
  await db.delete(npcAffinity);
  await db.delete(playerSkills);
  await db.delete(players);
  [{ id: pid }] = await db.insert(players).values({ name: "อาชง" }).returning({ id: players.id });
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

describe("E1 Farming Skill & F10 NPC Quests (DB integration)", () => {
  it("accumulates farming XP across actions and updates cached harvest skillProgress", async () => {
    const start = await getFarmingSkill(db, pid);
    expect(start.level).toBe(0);

    await addFarmingXp(db, pid, "harvest", NOW);
    await addFarmingXp(db, pid, "harvest", NOW);
    const after = await addFarmingXp(db, pid, "harvest", NOW); // 36 XP -> Lv.1 (>=30)
    expect(after.level).toBe(1);
    expect(after.xp).toBe(36);
    expect(getCachedFarmingProgress(pid)).toBeCloseTo(0.1);
  });

  it("offers a seasonal quest on talk, prevents reroll, and delivers rewards atomically", async () => {
    const deps = { seasonAt: () => "spring" as const, putInBackpack, rng: () => 0.0 };
    const offered = await talkToNpc(db, deps, { playerId: pid, npcId: "mint" }, NOW);
    expect(offered.kind).toBe("offered");
    if (offered.kind !== "offered") return;

    // Talking again returns the exact same active quest (no reroll)
    const repeat = await talkToNpc(db, deps, { playerId: pid, npcId: "mint" }, NOW + 1000);
    expect(repeat.kind).toBe("active");
    if (repeat.kind === "active") expect(repeat.quest.id).toBe(offered.quest.id);

    // Give player the requested fresh crops
    await db.insert(inventoryItems).values({
      playerId: pid,
      container: "backpack",
      slot: 0,
      itemId: offered.quest.wantItemId,
      star: 1,
      rotten: false,
      qty: offered.quest.wantQty,
      agedSeconds: 0,
      agedAt: new Date(NOW),
      movedAt: new Date(NOW),
    });

    const delivered = await deliverQuest(db, deps, { playerId: pid, questId: offered.quest.id }, NOW + 2000);
    expect(delivered.coins).toBe(offered.quest.rewardGold);
    expect(delivered.storyDone.length).toBeGreaterThan(10);

    const summary = await listQuestsAndAffinity(db, pid, NOW + 3000);
    expect(summary.activeQuests).toHaveLength(0);
    const mintAff = summary.affinities.find((a) => a.npcId === "mint");
    expect(mintAff?.points).toBe(offered.quest.rewardAffinity);
  });
});
