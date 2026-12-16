import { and, eq } from "drizzle-orm";
import { BALANCE } from "../../../shared/balance-config.js";
import {
  NODE_RESPAWN_MS,
  resourceYieldForTier,
  WILD_NODE_META,
  wildNodeAt,
} from "../../../shared/foraging.js";
import { resourceItemId } from "../../../shared/items.js";
import { ClientMessages } from "../../../shared/protocol.js";
import { spend } from "../../../shared/stamina.js";
import { standingTile } from "../../../shared/tilemap.js";
import { parseToolItem, type ToolTier } from "../../../shared/upgrades.js";
import { GameError } from "../../core/errors.js";
import type { GameModule } from "../../core/module.js";
import { runtime } from "../../core/runtime.js";
import { inventoryItems, players } from "../../db/schema/index.js";
import { recordStaminaSpend } from "../../db/stamina.js";
import { withTx } from "../../db/tx.js";
import { getFarm } from "../farm/index.js";
import { getMovement } from "../movement/index.js";
import { addSkillXp } from "../quests/skills.js";

/** nodeId -> respawnAtMs */
const clearedUntil = new Map<string, number>();

export function listClearedNodeIds(now = Date.now()): string[] {
  const out: string[] = [];
  for (const [id, until] of clearedUntil) {
    if (now < until) out.push(id);
    else clearedUntil.delete(id);
  }
  return out;
}

export const foragingModule: GameModule = {
  id: "foraging",
  domain: "I",
  messages: [
    {
      name: "foraging.clear",
      schema: ClientMessages["foraging.clear"],
      handler: async (ctx, d: { tileX: number; tileY: number }) => {
        if (ctx.playerId == null) throw new GameError("not_allowed");
        const body = getMovement().locate(ctx.sessionId);
        if (!body || body.away) throw new GameError("not_allowed");

        const map = getMovement().maps.get(body.zone);
        if (!map) throw new GameError("foraging.no_node");

        const stand = standingTile(map, body);
        const dist = Math.max(Math.abs(stand.tx - d.tileX), Math.abs(stand.ty - d.tileY));
        if (dist > 2) throw new GameError("farm.out_of_range");

        const node = wildNodeAt(body.zone, d.tileX, d.tileY);
        if (!node) throw new GameError("foraging.no_node");

        const now = Date.now();
        const until = clearedUntil.get(node.id);
        if (until != null && now < until) throw new GameError("foraging.no_node");

        const meta = WILD_NODE_META[node.kind];
        const db = runtime().db;

        await withTx(db, async (tx) => {
          // Verify player owns the matching tool and pick highest tier
          const bagRows = await tx
            .select({ itemId: inventoryItems.itemId })
            .from(inventoryItems)
            .where(and(eq(inventoryItems.playerId, ctx.playerId!), eq(inventoryItems.container, "backpack")));

          const order: ToolTier[] = ["wood", "copper", "iron", "gold", "iridium"];
          let bestTier: ToolTier | null = null;
          for (const r of bagRows) {
            const p = parseToolItem(r.itemId);
            if (p && p.kind === meta.tool) {
              if (!bestTier || order.indexOf(p.tier) > order.indexOf(bestTier)) {
                bestTier = p.tier;
              }
            }
          }
          if (!bestTier) throw new GameError("foraging.wrong_tool");

          // Spend stamina for chop / mine (scythe = 0)
          if (meta.staminaAction) {
            const [p] = await tx
              .select({ stamina: players.stamina, at: players.staminaAt })
              .from(players)
              .where(eq(players.id, ctx.playerId!))
              .for("update");
            if (!p) throw new GameError("not_allowed");
            const state =
              p.stamina == null || !p.at
                ? { value: BALANCE.stamina.max, updatedAtMs: now }
                : { value: p.stamina, updatedAtMs: p.at.getTime() };
            const r = spend(state, meta.staminaAction, now);
            if (!r.ok) throw new GameError("farm.not_enough_stamina");
            await tx
              .update(players)
              .set({ stamina: r.next.value, staminaAt: new Date(r.next.updatedAtMs) })
              .where(eq(players.id, ctx.playerId!));
            await recordStaminaSpend(tx, {
              playerId: ctx.playerId!,
              action: meta.staminaAction,
              amount: BALANCE.stamina.cost[meta.staminaAction],
              at: new Date(now),
            });
          }

          const qty = resourceYieldForTier(bestTier);
          await getFarm().putInBackpack(
            tx,
            ctx.playerId!,
            {
              itemId: resourceItemId(meta.resource),
              star: null,
              rotten: false,
              count: qty,
              agedHours: 0,
            },
            now,
          );
        });

        clearedUntil.set(node.id, now + NODE_RESPAWN_MS);
        await addSkillXp(db, ctx.playerId, meta.skill, meta.xp, now);
      },
    },
  ],
  routes: (app) => {
    app.get("/api/foraging/nodes", (_req, res) => {
      res.json({ clearedIds: listClearedNodeIds(Date.now()) });
    });
  },
};
