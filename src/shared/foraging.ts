import type { ResourceKind } from "./items.js";
import type { ToolKind, ToolTier } from "./upgrades.js";

export type WildNodeKind = "stump" | "rock" | "weeds";

export interface WildNodeDef {
  id: string;
  zone: string;
  tx: number;
  ty: number;
  kind: WildNodeKind;
}

export const NODE_RESPAWN_MS = 3 * 60_000;

export const WILD_NODE_META: Record<
  WildNodeKind,
  {
    nameTh: string;
    tool: ToolKind;
    resource: ResourceKind;
    staminaAction: "chop" | "mine" | null;
    skill: "foraging" | "mining";
    xp: number;
  }
> = {
  stump: {
    nameTh: "ตอไม้",
    tool: "axe",
    resource: "wood",
    staminaAction: "chop",
    skill: "foraging",
    xp: 10,
  },
  rock: {
    nameTh: "ก้อนหิน",
    tool: "pickaxe",
    resource: "stone",
    staminaAction: "mine",
    skill: "mining",
    xp: 12,
  },
  weeds: {
    nameTh: "กอหญ้ารก",
    tool: "scythe",
    resource: "fiber",
    staminaAction: null,
    skill: "foraging",
    xp: 5,
  },
};

/**
 * Deterministic wild clearable resource nodes placed on walkable grass/edges across outdoor zones.
 * Shared by server (validation + respawn) and client (rendering).
 */
export const WILD_NODES: readonly WildNodeDef[] = [
  // farm-lane-1 (alongside the central lane & starter plot edges)
  { id: "fl1-stump-1", zone: "farm-lane-1", tx: 10, ty: 20, kind: "stump" },
  { id: "fl1-rock-1", zone: "farm-lane-1", tx: 11, ty: 20, kind: "rock" },
  { id: "fl1-weeds-1", zone: "farm-lane-1", tx: 10, ty: 21, kind: "weeds" },
  { id: "fl1-stump-2", zone: "farm-lane-1", tx: 10, ty: 29, kind: "stump" },
  { id: "fl1-rock-2", zone: "farm-lane-1", tx: 11, ty: 29, kind: "rock" },
  { id: "fl1-weeds-2", zone: "farm-lane-1", tx: 12, ty: 29, kind: "weeds" },
  { id: "fl1-stump-3", zone: "farm-lane-1", tx: 38, ty: 20, kind: "stump" },
  { id: "fl1-rock-3", zone: "farm-lane-1", tx: 39, ty: 20, kind: "rock" },
  { id: "fl1-weeds-3", zone: "farm-lane-1", tx: 38, ty: 29, kind: "weeds" },
  { id: "fl1-stump-4", zone: "farm-lane-1", tx: 63, ty: 20, kind: "stump" },
  { id: "fl1-rock-4", zone: "farm-lane-1", tx: 64, ty: 29, kind: "rock" },
  { id: "fl1-weeds-4", zone: "farm-lane-1", tx: 65, ty: 29, kind: "weeds" },

  // town-plaza (grassy west/south park edges)
  { id: "tp-weeds-1", zone: "town-plaza", tx: 11, ty: 30, kind: "weeds" },
  { id: "tp-weeds-2", zone: "town-plaza", tx: 12, ty: 31, kind: "weeds" },
  { id: "tp-stump-1", zone: "town-plaza", tx: 10, ty: 32, kind: "stump" },
  { id: "tp-rock-1", zone: "town-plaza", tx: 13, ty: 32, kind: "rock" },

  // town-mountain (rich wood & stone area)
  { id: "tm-stump-1", zone: "town-mountain", tx: 18, ty: 22, kind: "stump" },
  { id: "tm-stump-2", zone: "town-mountain", tx: 22, ty: 20, kind: "stump" },
  { id: "tm-rock-1", zone: "town-mountain", tx: 25, ty: 22, kind: "rock" },
  { id: "tm-rock-2", zone: "town-mountain", tx: 28, ty: 21, kind: "rock" },
  { id: "tm-weeds-1", zone: "town-mountain", tx: 20, ty: 24, kind: "weeds" },
  { id: "tm-weeds-2", zone: "town-mountain", tx: 26, ty: 24, kind: "weeds" },
];

export function wildNodeAt(zone: string, tx: number, ty: number): WildNodeDef | null {
  return WILD_NODES.find((n) => n.zone === zone && n.tx === tx && n.ty === ty) ?? null;
}

export function resourceYieldForTier(tier: ToolTier): number {
  switch (tier) {
    case "copper": return 2;
    case "iron": return 2;
    case "gold": return 3;
    case "iridium": return 4;
    default: return 1;
  }
}
