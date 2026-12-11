import { BALANCE } from "./balance-config.js";

/**
 * แคตตาล็อกไอเทม (ชั่วคราว) — ชื่อพืชจริงรอทีมโหวต #49 จึงใช้ id ตามฤดู + ช่อง ไปก่อน
 * รูปแบบ: `crop.<season>.<slot>` (ผลผลิต) · `seed.<season>.<slot>` (เมล็ด)
 * เมื่อชื่อเคาะ: เพิ่ม alias ชื่อจริง → ช่อง ที่นี่ที่เดียว
 */
export type Season = "spring" | "summer" | "autumn" | "winter";
export type CropSlot = keyof typeof BALANCE.crops.slots;

export const cropItemId = (season: Season, slot: CropSlot) => `crop.${season}.${slot}`;
export const seedItemId = (season: Season, slot: CropSlot) => `seed.${season}.${slot}`;

const SEASONS: readonly string[] = ["spring", "summer", "autumn", "winter"];
export function parseCropItem(itemId: string): { kind: "crop" | "seed"; season: Season; slot: CropSlot } | null {
  const [kind, season, slot] = itemId.split(".");
  if ((kind !== "crop" && kind !== "seed") || !SEASONS.includes(season!) || !(slot! in BALANCE.crops.slots)) return null;
  return { kind, season: season as Season, slot: slot as CropSlot };
}

/** ราคาขายระดับปกติ (1★, ก่อนตัวคูณฤดู/ตลาด/ค่าธรรมเนียม) — null = ขายไม่ได้/ไม่รู้จัก */
export function baseSellPrice(itemId: string): number | null {
  const c = parseCropItem(itemId);
  return c?.kind === "crop" ? BALANCE.crops.slots[c.slot].sellPrice : null;
}

/** ตัวคูณราคาตามดาว (null = ของไม่มีดาว = ×1) */
export const starMultiplier = (star: number | null) => (star == null ? 1 : BALANCE.crops.starPriceMultiplier[star - 1] ?? 1);
