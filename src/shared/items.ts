import { BALANCE } from "./balance-config.js";

/**
 * รูปแบบไอเท็มพืชใช้ id คงที่ `crop.<season>.<slot>` (ผลผลิต) · `seed.<season>.<slot>` (เมล็ด)
 * ชื่อและ metadata ของ roster ที่อนุมัติแล้วอยู่ใน `crops.ts`; ราคา/เวลาอยู่ใน BALANCE.
 */
export type Season = "spring" | "summer" | "autumn" | "winter";
export type CropSlot = keyof typeof BALANCE.crops.slots;

export const cropItemId = (season: Season, slot: CropSlot) => `crop.${season}.${slot}`;
export const seedItemId = (season: Season, slot: CropSlot) => `seed.${season}.${slot}`;

const SEASONS: readonly string[] = ["spring", "summer", "autumn", "winter"];
const FISH_BASE_SELL_PRICES: Readonly<Record<string, number>> = BALANCE.fish.baseSellPrice;
export function parseCropItem(itemId: string): { kind: "crop" | "seed"; season: Season; slot: CropSlot } | null {
  const [kind, season, slot] = itemId.split(".");
  if ((kind !== "crop" && kind !== "seed") || !SEASONS.includes(season!) || !(slot! in BALANCE.crops.slots)) return null;
  return { kind, season: season as Season, slot: slot as CropSlot };
}

/** ราคาขายระดับปกติ (1★, ก่อนตัวคูณฤดู/ตลาด/ค่าธรรมเนียม) — null = ขายไม่ได้/ไม่รู้จัก */
export function baseSellPrice(itemId: string): number | null {
  const c = parseCropItem(itemId);
  if (c?.kind === "crop") return BALANCE.crops.slots[c.slot].sellPrice;
  if (parseFishItem(itemId)) return FISH_BASE_SELL_PRICES[itemId] ?? null;
  return null;
}

/** ตัวคูณราคาตามดาว (null = ของไม่มีดาว = ×1) */
export const starMultiplier = (star: number | null) => (star == null ? 1 : BALANCE.crops.starPriceMultiplier[star - 1] ?? 1);

/** ปุ๋ย: `fertilizer.<สูตร>` (BALANCE.crops.fertilizer) */
export type FertilizerKind = "compost" | "manure" | "fishEmulsion";
export const fertilizerItemId = (f: FertilizerKind) => `fertilizer.${f}`;
export function parseFertilizerItem(itemId: string): FertilizerKind | null {
  const [kind, f] = itemId.split(".");
  return kind === "fertilizer" && (f === "compost" || f === "manure" || f === "fishEmulsion") && itemId.split(".").length === 2 ? f : null;
}

/** I1 ปลา: server เพิ่มกองเข้ากระเป๋าตาม item ID */
export function parseFishItem(itemId: string): boolean {
  return itemId.startsWith("fish.") && itemId.split(".").length === 2;
}

/**
 * เครื่องมือ: `tool.<ชนิด>.<ระดับ>` · กองไม่ได้ (1 ชิ้น = 1 ช่อง — มติ 2026-12-11)
 * ระดับไม้คราฟเองได้และพังเมื่อใช้ครบจำนวนครั้ง (#31 — จำนวนครั้งยังไม่เคาะ) · Copper+ ซื้อร้านช่าง (หลัง Demo)
 */
export type ToolKind = "hoe" | "wateringCan" | "axe" | "pickaxe" | "scythe";
export type ToolTier = "wood";
export const toolItemId = (kind: ToolKind, tier: ToolTier = "wood") => `tool.${kind}.${tier}`;
/** "เครื่องมือไม้ครบชุด" ของชุดเริ่มต้น (มติ #64 · docs/game-design/16 ข้อ 5: จอบ/บัวรดน้ำ/ขวาน/อีเต้อ/เคียว) */
export const WOOD_TOOL_SET: readonly ToolKind[] = ["hoe", "wateringCan", "axe", "pickaxe", "scythe"];

/** ทรัพยากรธรรมชาติจากการเคลียร์พื้นที่/ของป่า: `res.wood`, `res.stone`, `res.fiber` */
export type ResourceKind = "wood" | "stone" | "fiber";
export const resourceItemId = (r: ResourceKind) => `res.${r}`;
export function parseResourceItem(itemId: string): ResourceKind | null {
  const [kind, r] = itemId.split(".");
  return kind === "res" && (r === "wood" || r === "stone" || r === "fiber") && itemId.split(".").length === 2 ? r : null;
}
