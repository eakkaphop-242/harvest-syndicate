import { and, eq } from "drizzle-orm";
import { BALANCE } from "../../../shared/balance-config.js";
import { staminaNow } from "../../../shared/stamina.js";
import {
  buildLandLevelsView,
  cropEatStamina,
  LAND_MAX_LEVEL,
  nextLandPrice,
  nextToolTier,
  parseToolItem,
  TOOL_KIND_META,
  TOOL_KINDS,
  TOOL_TIER_LABEL_TH,
  TOOL_UPGRADE_PRICE,
  toolAoELabelTh,
  type LandLevelView,
  type ToolKind,
  type ToolTier,
} from "../../../shared/upgrades.js";
import { GameError } from "../../core/errors.js";
import { changeCash } from "../../db/ledger.js";
import { farmPlots, inventoryItems, players } from "../../db/schema/index.js";
import { withTx } from "../../db/tx.js";
import type { Database } from "../../db/types.js";

export interface ToolUpgradeView {
  kind: ToolKind;
  nameTh: string;
  descTh: string;
  owned: boolean;
  currentTier: ToolTier | null;
  currentItemId: string | null;
  currentTierLabelTh: string | null;
  currentEffectTh: string | null;
  nextTier: ToolTier | null;
  nextItemId: string | null;
  nextTierLabelTh: string | null;
  nextEffectTh: string | null;
  nextPrice: number | null;
}

export interface LandExpansionView {
  zone: string;
  plot: string;
  level: number;
  maxLevel: number;
  nextLevel: number | null;
  nextPrice: number | null;
  levels: LandLevelView[];
}

export interface UpgradesSnapshot {
  cash: number;
  tools: ToolUpgradeView[];
  land: LandExpansionView | null;
}

export async function getUpgradesState(db: Database, playerId: number): Promise<UpgradesSnapshot> {
  const [player] = await db
    .select({ cash: players.cash })
    .from(players)
    .where(eq(players.id, playerId));
  if (!player) throw new GameError("not_allowed");

  const items = await db
    .select({ itemId: inventoryItems.itemId })
    .from(inventoryItems)
    .where(and(eq(inventoryItems.playerId, playerId), eq(inventoryItems.container, "backpack")));

  const ownedByKind = new Map<ToolKind, { tier: ToolTier; itemId: string }>();
  for (const row of items) {
    const parsed = parseToolItem(row.itemId);
    if (parsed) ownedByKind.set(parsed.kind, { tier: parsed.tier, itemId: row.itemId });
  }

  const tools: ToolUpgradeView[] = TOOL_KINDS.map((kind) => {
    const meta = TOOL_KIND_META[kind];
    const owned = ownedByKind.get(kind);
    if (!owned) {
      return {
        kind,
        nameTh: meta.nameTh,
        descTh: meta.descTh,
        owned: false,
        currentTier: null,
        currentItemId: null,
        currentTierLabelTh: null,
        currentEffectTh: null,
        nextTier: "wood",
        nextItemId: `tool.${kind}.wood`,
        nextTierLabelTh: TOOL_TIER_LABEL_TH.wood,
        nextEffectTh: toolAoELabelTh(kind, "wood"),
        nextPrice: 100,
      };
    }
    const next = nextToolTier(owned.tier);
    return {
      kind,
      nameTh: meta.nameTh,
      descTh: meta.descTh,
      owned: true,
      currentTier: owned.tier,
      currentItemId: owned.itemId,
      currentTierLabelTh: TOOL_TIER_LABEL_TH[owned.tier],
      currentEffectTh: toolAoELabelTh(kind, owned.tier),
      nextTier: next,
      nextItemId: next ? `tool.${kind}.${next}` : null,
      nextTierLabelTh: next ? TOOL_TIER_LABEL_TH[next] : null,
      nextEffectTh: next ? toolAoELabelTh(kind, next) : null,
      nextPrice: next ? TOOL_UPGRADE_PRICE[next] : null,
    };
  });

  const [plotRow] = await db
    .select({ zone: farmPlots.zone, plot: farmPlots.plot, landLevel: farmPlots.landLevel })
    .from(farmPlots)
    .where(eq(farmPlots.ownerId, playerId))
    .limit(1);

  const land: LandExpansionView | null = plotRow
    ? {
        zone: plotRow.zone,
        plot: plotRow.plot,
        level: plotRow.landLevel,
        maxLevel: LAND_MAX_LEVEL,
        nextLevel: plotRow.landLevel < LAND_MAX_LEVEL ? plotRow.landLevel + 1 : null,
        nextPrice: nextLandPrice(plotRow.landLevel),
        levels: buildLandLevelsView(plotRow.landLevel),
      }
    : null;

  return { cash: player.cash, tools, land };
}

export async function upgradeTool(db: Database, playerId: number, kind: ToolKind) {
  return withTx(db, async (tx) => {
    const rows = await tx
      .select()
      .from(inventoryItems)
      .where(and(eq(inventoryItems.playerId, playerId), eq(inventoryItems.container, "backpack")))
      .for("update");

    const ownedRow = rows.find((r) => {
      const p = parseToolItem(r.itemId);
      return p?.kind === kind;
    });
    if (!ownedRow) throw new GameError("farm.no_item");

    const parsed = parseToolItem(ownedRow.itemId)!;
    const next = nextToolTier(parsed.tier);
    if (!next) throw new GameError("not_allowed");

    const price = TOOL_UPGRADE_PRICE[next];
    const cashRes = await changeCash(tx, {
      playerId,
      delta: -price,
      reason: "upgrade.tool",
      refType: "tool",
      refId: `${kind}.${next}`,
    });

    const nextItemId = `tool.${kind}.${next}`;
    await tx
      .update(inventoryItems)
      .set({ itemId: nextItemId })
      .where(eq(inventoryItems.id, ownedRow.id));

    return {
      kind,
      fromTier: parsed.tier,
      toTier: next,
      itemId: nextItemId,
      price,
      balance: cashRes.balance,
    };
  });
}

export async function expandLand(db: Database, playerId: number) {
  return withTx(db, async (tx) => {
    const [plotRow] = await tx
      .select()
      .from(farmPlots)
      .where(eq(farmPlots.ownerId, playerId))
      .limit(1)
      .for("update");

    if (!plotRow) throw new GameError("farm.no_permission");
    const price = nextLandPrice(plotRow.landLevel);
    if (price == null) throw new GameError("not_allowed");

    const nextLevel = plotRow.landLevel + 1;
    const cashRes = await changeCash(tx, {
      playerId,
      delta: -price,
      reason: "upgrade.land",
      refType: "plot",
      refId: `${plotRow.zone}:${plotRow.plot}:L${nextLevel}`,
    });

    await tx
      .update(farmPlots)
      .set({ landLevel: nextLevel })
      .where(and(eq(farmPlots.zone, plotRow.zone), eq(farmPlots.plot, plotRow.plot)));

    return {
      zone: plotRow.zone,
      plot: plotRow.plot,
      level: nextLevel,
      price,
      balance: cashRes.balance,
    };
  });
}

export async function listZoneLandLevels(db: Database, zone: string): Promise<Record<string, number>> {
  const rows = await db
    .select({ plot: farmPlots.plot, landLevel: farmPlots.landLevel })
    .from(farmPlots)
    .where(eq(farmPlots.zone, zone));
  const out: Record<string, number> = {};
  for (const r of rows) out[r.plot] = r.landLevel;
  return out;
}

export async function eatCropFromBackpack(db: Database, playerId: number, slot: number, now = Date.now()) {
  return withTx(db, async (tx) => {
    const [row] = await tx
      .select()
      .from(inventoryItems)
      .where(
        and(
          eq(inventoryItems.playerId, playerId),
          eq(inventoryItems.container, "backpack"),
          eq(inventoryItems.slot, slot),
        ),
      )
      .for("update");
    if (!row || row.rotten) throw new GameError("farm.invalid_item");
    const gain = cropEatStamina(row.itemId, row.star);
    if (gain == null) throw new GameError("farm.invalid_item");

    const [player] = await tx
      .select({ stamina: players.stamina, at: players.staminaAt })
      .from(players)
      .where(eq(players.id, playerId))
      .for("update");
    if (!player) throw new GameError("not_allowed");

    const cur =
      player.stamina == null || !player.at
        ? BALANCE.stamina.max
        : staminaNow({ value: player.stamina, updatedAtMs: player.at.getTime() }, now);
    const next = Math.min(BALANCE.stamina.max, cur + gain);
    const restored = Math.max(0, Math.round(next - cur));

    if (row.qty > 1) {
      await tx.update(inventoryItems).set({ qty: row.qty - 1 }).where(eq(inventoryItems.id, row.id));
    } else {
      await tx.delete(inventoryItems).where(eq(inventoryItems.id, row.id));
    }
    await tx
      .update(players)
      .set({ stamina: next, staminaAt: new Date(now) })
      .where(eq(players.id, playerId));

    return {
      itemId: row.itemId,
      restored,
      stamina: Math.round(next),
      max: BALANCE.stamina.max,
    };
  });
}
