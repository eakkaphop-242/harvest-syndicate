import { and, asc, eq, lte, sql } from "drizzle-orm";
import {
  affinityTierLabel,
  pickQuestCard,
  QUEST_CONFIG,
  resolveQuestCard,
  type QuestNpcId,
} from "../../../shared/quests.js";
import { freshView } from "../../../shared/spoilage.js";
import { GameError } from "../../core/errors.js";
import { changeCash } from "../../db/ledger.js";
import { inventoryItems, npcAffinity, playerQuests, players } from "../../db/schema/index.js";
import { withTx } from "../../db/tx.js";
import type { Database, Tx } from "../../db/types.js";
import type { Farm } from "../farm/service.js";
import type { Season } from "../world/clock.js";

export interface QuestDeps {
  seasonAt: (t: number) => Season;
  putInBackpack: Farm["putInBackpack"];
  rng?: () => number;
}

export interface ActiveQuestView {
  id: number;
  npcId: QuestNpcId;
  cardId: string;
  titleTh: string;
  wantItemId: string;
  wantQty: number;
  rewardGold: number;
  rewardAffinity: number;
  rewardItemId: string | null;
  rewardItemQty: number;
  storyAsk: string;
  storyDone: string;
  expiresAt: string;
}

export interface NpcAffinityView {
  npcId: QuestNpcId;
  points: number;
  level: number;
  labelTh: string;
  nextPoints: number | null;
}

function toQuestView(r: typeof playerQuests.$inferSelect): ActiveQuestView {
  return {
    id: r.id,
    npcId: r.npcId as QuestNpcId,
    cardId: r.cardId,
    titleTh: r.titleTh,
    wantItemId: r.wantItemId,
    wantQty: r.wantQty,
    rewardGold: r.rewardGold,
    rewardAffinity: r.rewardAffinity,
    rewardItemId: r.rewardItemId,
    rewardItemQty: r.rewardItemQty,
    storyAsk: r.storyAsk,
    storyDone: r.storyDone,
    expiresAt: r.expiresAt.toISOString(),
  };
}

/** อัปเดตเควสที่หมดอายุแล้วและคืนรายการเควสที่กำลังถือ + ความสนิทของมิ้นท์/โมจิ */
export async function listQuestsAndAffinity(db: Database, playerId: number, now: number) {
  const nowDate = new Date(now);
  await db
    .update(playerQuests)
    .set({ status: "expired" })
    .where(and(eq(playerQuests.playerId, playerId), eq(playerQuests.status, "active"), lte(playerQuests.expiresAt, nowDate)));

  const activeRows = await db
    .select()
    .from(playerQuests)
    .where(and(eq(playerQuests.playerId, playerId), eq(playerQuests.status, "active")))
    .orderBy(asc(playerQuests.id));

  const affRows = await db.select().from(npcAffinity).where(eq(npcAffinity.playerId, playerId));
  const affMap = new Map(affRows.map((r) => [r.npcId, r.points]));

  const npcs: readonly QuestNpcId[] = ["mint", "mochi"];
  const affinities: NpcAffinityView[] = npcs.map((npcId) => {
    const points = affMap.get(npcId) ?? 0;
    const tier = affinityTierLabel(points);
    return { npcId, points, ...tier };
  });

  return {
    activeQuests: activeRows.map(toQuestView),
    affinities,
  };
}

/**
 * คุยกับ NPC (F10):
 * - ถ้าถือเควสของ NPC ตัวนี้อยู่แล้ว → คืนเควสเดิม
 * - ถ้าไม่ได้พักและยังถือเควสไม่เต็ม → ทอยโอกาสออกการ์ดใหม่แล้วบันทึกทันที (กันรีโรล)
 * - ไม่ออก/พักอยู่ → คืน `{ kind: "chat" }`
 */
export async function talkToNpc(
  db: Database,
  deps: QuestDeps,
  input: { playerId: number; npcId: QuestNpcId },
  now: number,
): Promise<{ kind: "active" | "offered"; quest: ActiveQuestView } | { kind: "chat" }> {
  const rng = deps.rng ?? Math.random;
  const nowDate = new Date(now);

  return withTx(db, async (tx: Tx) => {
    // หมดอายุเควสเก่าก่อน
    await tx
      .update(playerQuests)
      .set({ status: "expired" })
      .where(and(eq(playerQuests.playerId, input.playerId), eq(playerQuests.status, "active"), lte(playerQuests.expiresAt, nowDate)));

    const active = await tx
      .select()
      .from(playerQuests)
      .where(and(eq(playerQuests.playerId, input.playerId), eq(playerQuests.status, "active")))
      .orderBy(asc(playerQuests.id))
      .for("update");

    const existing = active.find((q) => q.npcId === input.npcId);
    if (existing) {
      return { kind: "active" as const, quest: toQuestView(existing) };
    }
    if (active.length >= QUEST_CONFIG.maxActiveQuests) {
      return { kind: "chat" as const };
    }

    await tx
      .insert(npcAffinity)
      .values({ playerId: input.playerId, npcId: input.npcId, points: 0 })
      .onConflictDoNothing();
    const [aff] = await tx
      .select()
      .from(npcAffinity)
      .where(and(eq(npcAffinity.playerId, input.playerId), eq(npcAffinity.npcId, input.npcId)))
      .for("update");

    const cooldownMs = QUEST_CONFIG.npcCooldownMinutes * 60_000;
    if (aff?.lastTalkOfferAt && now - aff.lastTalkOfferAt.getTime() < cooldownMs) {
      return { kind: "chat" as const };
    }

    // ล็อกเวลาทอยทันทีไม่ว่าจะออกหรือไม่ → กันสแปมคุยรีโรล
    await tx
      .update(npcAffinity)
      .set({ lastTalkOfferAt: nowDate })
      .where(and(eq(npcAffinity.playerId, input.playerId), eq(npcAffinity.npcId, input.npcId)));

    if (rng() >= QUEST_CONFIG.offerChance) {
      return { kind: "chat" as const };
    }

    const card = pickQuestCard(input.npcId, aff?.lastCardId ?? null, rng);
    if (!card) return { kind: "chat" as const };

    const [player] = await tx.select({ name: players.name }).from(players).where(eq(players.id, input.playerId));
    const resolved = resolveQuestCard(card, deps.seasonAt(now), player?.name ?? "ชาวสวน");
    const expiresAt = new Date(now + resolved.expireHours * 3_600_000);

    const [inserted] = await tx
      .insert(playerQuests)
      .values({
        playerId: input.playerId,
        npcId: resolved.npcId,
        cardId: resolved.cardId,
        titleTh: resolved.titleTh,
        wantItemId: resolved.wantItemId,
        wantQty: resolved.wantQty,
        rewardGold: resolved.rewardGold,
        rewardAffinity: resolved.rewardAffinity,
        rewardItemId: resolved.rewardItemId,
        rewardItemQty: resolved.rewardItemQty,
        storyAsk: resolved.storyAsk,
        storyDone: resolved.storyDone,
        status: "active",
        expiresAt,
      })
      .returning();

    await tx
      .update(npcAffinity)
      .set({ lastCardId: resolved.cardId, lastTalkOfferAt: nowDate })
      .where(and(eq(npcAffinity.playerId, input.playerId), eq(npcAffinity.npcId, input.npcId)));

    return { kind: "offered" as const, quest: toQuestView(inserted!) };
  });
}

/** ส่งของปิดคำขอ NPC — หักผักสดจากกระเป๋า + จ่ายเงินผ่าน ledger + ให้เมล็ดแถม + บวกความสนิท ใน Tx เดียว */
export async function deliverQuest(
  db: Database,
  deps: QuestDeps,
  input: { playerId: number; questId: number },
  now: number,
) {
  if (!Number.isSafeInteger(input.questId) || input.questId <= 0) {
    throw new GameError("invalid_payload");
  }
  const nowDate = new Date(now);

  return withTx(db, async (tx: Tx) => {
    const [q] = await tx
      .select()
      .from(playerQuests)
      .where(and(eq(playerQuests.id, input.questId), eq(playerQuests.playerId, input.playerId), eq(playerQuests.status, "active")))
      .for("update");
    if (!q) throw new GameError("farm.no_item");
    if (q.expiresAt.getTime() <= now) {
      await tx.update(playerQuests).set({ status: "expired" }).where(eq(playerQuests.id, q.id));
      throw new GameError("farm.no_item");
    }

    const bag = await tx
      .select()
      .from(inventoryItems)
      .where(and(eq(inventoryItems.playerId, input.playerId), eq(inventoryItems.container, "backpack"), eq(inventoryItems.itemId, q.wantItemId)))
      .orderBy(asc(inventoryItems.slot))
      .for("update");

    const usable = bag.filter((r) => !freshView(r, "backpack", now).rotten);
    const available = usable.reduce((sum, r) => sum + r.qty, 0);
    if (available < q.wantQty) throw new GameError("farm.no_item");

    let need = q.wantQty;
    for (const row of usable) {
      if (need <= 0) break;
      const take = Math.min(need, row.qty);
      if (take === row.qty) {
        await tx.delete(inventoryItems).where(eq(inventoryItems.id, row.id));
      } else {
        await tx.update(inventoryItems).set({ qty: row.qty - take }).where(eq(inventoryItems.id, row.id));
      }
      need -= take;
    }

    const cash = await changeCash(tx, {
      playerId: input.playerId,
      delta: q.rewardGold,
      reason: "quest.reward",
      refType: "quest",
      refId: String(q.id),
      idempotencyKey: `quest:${q.id}:reward`,
    });

    if (q.rewardItemId && q.rewardItemQty > 0) {
      await deps.putInBackpack(
        tx,
        input.playerId,
        { itemId: q.rewardItemId, star: null, rotten: false, count: q.rewardItemQty, agedHours: 0 },
        now,
      );
    }

    await tx
      .insert(npcAffinity)
      .values({ playerId: input.playerId, npcId: q.npcId, points: q.rewardAffinity, lastTalkOfferAt: nowDate })
      .onConflictDoUpdate({
        target: [npcAffinity.playerId, npcAffinity.npcId],
        set: {
          points: sql`${npcAffinity.points} + ${q.rewardAffinity}`,
          lastTalkOfferAt: nowDate,
        },
      });

    await tx
      .update(playerQuests)
      .set({ status: "completed", completedAt: nowDate })
      .where(eq(playerQuests.id, q.id));

    return {
      coins: cash.balance,
      rewardGold: q.rewardGold,
      rewardAffinity: q.rewardAffinity,
      rewardItemId: q.rewardItemId,
      rewardItemQty: q.rewardItemQty,
      storyDone: q.storyDone,
    };
  });
}
