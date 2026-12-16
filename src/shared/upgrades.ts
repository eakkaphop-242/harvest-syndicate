import { BALANCE } from "./balance-config.js";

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
