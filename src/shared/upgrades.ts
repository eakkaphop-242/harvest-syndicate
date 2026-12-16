import { BALANCE } from "./balance-config.js";
import { parseCropItem } from "./items.js";
import type { Facing } from "./tilemap.js";

export const TOOL_KINDS = ["hoe", "wateringCan", "axe", "pickaxe", "scythe"] as const;
export type ToolKind = (typeof TOOL_KINDS)[number];

export const TOOL_TIERS = ["wood", "copper", "iron", "gold", "iridium"] as const;
export type ToolTier = (typeof TOOL_TIERS)[number];

export const TOOL_UPGRADE_PRICE: Record<ToolTier, number> = {
  wood: 0,
  copper: 500,
  iron: 1_500,
  gold: 4_000,
  iridium: 10_000,
};

export const TOOL_KIND_META: Record<ToolKind, { nameTh: string; descTh: string }> = {
  hoe: { nameTh: "จอบ", descTh: "พรวนดินเป็นแปลงปลูก — ระดับสูงขยายพื้นที่พรวน (1×3 → 3×6)" },
  wateringCan: { nameTh: "บัวรดน้ำ", descTh: "รดน้ำพืช — ระดับสูงรดน้ำพร้อมกันหลายช่อง (1×3 → 3×6)" },
  axe: { nameTh: "ขวาน", descTh: "ตัดไม้และเคลียร์ตอไม้บนแปลง" },
  pickaxe: { nameTh: "อีเต้อ", descTh: "ทุบหินและถอนแปลงที่พรวนผิด" },
  scythe: { nameTh: "เคียว", descTh: "เกี่ยวหญ้าและวัชพืชรอบฟาร์ม" },
};

export const TOOL_TIER_LABEL_TH: Record<ToolTier, string> = {
  wood: "ไม้",
  copper: "ทองแดง",
  iron: "เหล็ก",
  gold: "ทอง",
  iridium: "อิริเดียม",
};

export function toolAoELabelTh(kind: ToolKind, tier: ToolTier): string {
  if (kind === "hoe" || kind === "wateringCan") {
    switch (tier) {
      case "wood": return "1×1 ช่อง";
      case "copper": return "1×3 ช่อง";
      case "iron": return "1×5 ช่อง";
      case "gold": return "3×3 ช่อง";
      case "iridium": return "3×6 ช่อง";
    }
  }
  switch (tier) {
    case "wood": return "พลังพื้นฐาน";
    case "copper": return "แรงขึ้น +25%";
    case "iron": return "แรงขึ้น +50%";
    case "gold": return "แรงขึ้น +80%";
    case "iridium": return "ระดับสูงสุด";
  }
}

export function parseToolItem(itemId: string): { kind: ToolKind; tier: ToolTier } | null {
  if (!itemId.startsWith("tool.")) return null;
  const parts = itemId.split(".");
  if (parts.length !== 3) return null;
  const kind = parts[1] as ToolKind;
  const tier = parts[2] as ToolTier;
  if (!TOOL_KINDS.includes(kind) || !TOOL_TIERS.includes(tier)) return null;
  return { kind, tier };
}

export function nextToolTier(current: ToolTier): ToolTier | null {
  const idx = TOOL_TIERS.indexOf(current);
  if (idx < 0 || idx >= TOOL_TIERS.length - 1) return null;
  return TOOL_TIERS[idx + 1]!;
}

export const LAND_MAX_LEVEL = BALANCE.land.levels.length;

export interface LandLevelView {
  level: number;
  w: number;
  h: number;
  tiles: number;
  price: number;
  unlocked: boolean;
}

export function buildLandLevelsView(currentLevel: number): LandLevelView[] {
  return BALANCE.land.levels.map((lv, idx) => {
    const level = idx + 1;
    return {
      level,
      w: lv.w,
      h: lv.h,
      tiles: lv.w * lv.h,
      price: lv.price,
      unlocked: level <= currentLevel,
    };
  });
}

export function nextLandPrice(currentLevel: number): number | null {
  if (currentLevel < 1 || currentLevel >= LAND_MAX_LEVEL) return null;
  return BALANCE.land.levels[currentLevel]!.price;
}

/** ช่องเป้าหมาย AoE ของจอบ/บัวรดน้ำตามระดับเครื่องมือ (wood 1×1, copper 1×3, iron 1×5, gold 3×3, iridium 3×6) */
export function toolAoEOffsetsForTier(tier: ToolTier, facing: Facing): Array<{ dx: number; dy: number }> {
  const fwd =
    facing === "up"
      ? { x: 0, y: -1 }
      : facing === "down"
        ? { x: 0, y: 1 }
        : facing === "left"
          ? { x: -1, y: 0 }
          : { x: 1, y: 0 };
  const side = { x: -fwd.y, y: fwd.x };
  const out: Array<{ dx: number; dy: number }> = [];
  const push = (f: number, s: number) => out.push({ dx: fwd.x * f + side.x * s, dy: fwd.y * f + side.y * s });

  if (tier === "copper") {
    for (let f = 0; f < 3; f++) push(f, 0);
    return out;
  }
  if (tier === "iron") {
    for (let f = 0; f < 5; f++) push(f, 0);
    return out;
  }
  if (tier === "gold") {
    for (let f = 0; f < 3; f++) for (let s = -1; s <= 1; s++) push(f, s);
    return out;
  }
  if (tier === "iridium") {
    for (let f = 0; f < 6; f++) for (let s = -1; s <= 1; s++) push(f, s);
    return out;
  }
  return [{ dx: 0, dy: 0 }];
}

const CROP_STAMINA_BY_SLOT: Record<string, number> = {
  fast: 12,
  mid: 18,
  regrow: 20,
  premium: 30,
};

/** พลังกายที่ฟื้นได้จากการกินผลผลิตสด (B5 เบื้องต้น — ผักเน่ากินไม่ได้) */
export function cropEatStamina(itemId: string, star: number | null | undefined): number | null {
  const c = parseCropItem(itemId);
  if (!c || c.kind !== "crop") return null;
  const base = CROP_STAMINA_BY_SLOT[c.slot] ?? 12;
  const starBonus = Math.max(0, (star ?? 1) - 1) * 3;
  return base + starBonus;
}
