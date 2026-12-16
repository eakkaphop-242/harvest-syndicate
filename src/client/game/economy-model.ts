import { BALANCE } from "../../shared/balance-config.js";
import { CROPS } from "../../shared/crops.js";
import { FISH_ROSTER } from "../../shared/fishing.js";
import type { StoreId } from "../../shared/inventory.js";
import { parseCropItem, parseFertilizerItem, parseFishItem, parseResourceItem, type Season } from "../../shared/items.js";

export interface StoreMeta {
  id: StoreId;
  titleTh: string;
  subtitleTh: string;
  acceptHintTh: string;
}

export const STORE_META: Record<StoreId, StoreMeta> = {
  shippingBin: {
    id: "shippingBin",
    titleTh: "กล่องส่งขาย (Shipping Bin)",
    subtitleTh: "ตัดรอบขายอัตโนมัติทุก 6 ชม. · ค่าบริการ 10% · ถอนคืนได้ก่อนตัดรอบ",
    acceptHintTh: "รับเฉพาะผลผลิตที่ยังไม่เน่า",
  },
  silo: {
    id: "silo",
    titleTh: "ไซโลเก็บผลผลิต (Silo)",
    subtitleTh: "เก็บผักและเมล็ดพันธุ์ · ชะลอการเน่า 50%",
    acceptHintTh: "รับผักและเมล็ดพันธุ์",
  },
  barn: {
    id: "barn",
    titleTh: "โรงเก็บอุปกรณ์ (Barn)",
    subtitleTh: "เก็บปุ๋ยและเครื่องมือทำสวน",
    acceptHintTh: "รับปุ๋ยและเครื่องมือ",
  },
  fridge: {
    id: "fridge",
    titleTh: "ตู้เย็นในบ้าน (Fridge)",
    subtitleTh: "หยุดการเน่าเสียของผัก 100%",
    acceptHintTh: "รับเฉพาะผลผลิตผัก",
  },
};

export interface StoreItemView {
  id: number;
  itemId: string;
  qty: number;
  star: number | null;
  freshness: string;
  agedHours: number;
}

export interface StoreSnapshot {
  limit: number | null;
  items: StoreItemView[];
}

export type StoresSnapshot = Record<StoreId, StoreSnapshot>;

export interface ShopSeedView {
  itemId: string;
  cropId: string;
  nameTh: string;
  nameEn: string;
  season: Season;
  slot: keyof typeof BALANCE.crops.slots;
  seedPrice: number;
  baseSellPrice: number;
  growRealMinutes: number;
  regrowRealMinutes: number | null;
  yieldPerHarvest: number;
}

export interface ShopCatalogSnapshot {
  season: Season;
  winterSellMultiplier: number;
  seeds: ShopSeedView[];
  marketMultipliers: Record<string, number>;
}

const TOOL_NAMES_TH: Record<string, string> = {
  hoe: "จอบ",
  wateringCan: "บัวรดน้ำ",
  axe: "ขวาน",
  pickaxe: "อีเต้อ",
  scythe: "เคียว",
};

const TOOL_TIERS_TH: Record<string, string> = {
  wood: "ไม้",
  copper: "ทองแดง",
  iron: "เหล็ก",
  gold: "ทอง",
  iridium: "อิริเดียม",
};

const FISH_BY_ID = new Map(FISH_ROSTER.map((f) => [f.itemId, f]));

const FERTILIZER_NAMES_TH: Record<string, string> = {
  compost: "ปุ๋ยหมัก (Compost)",
  manure: "ปุ๋ยคอก (Manure)",
  fishEmulsion: "ปุ๋ยน้ำปลาหมัก",
};

const SEASON_NAMES_TH: Record<Season, string> = {
  spring: "ใบไม้ผลิ",
  summer: "ฤดูร้อน",
  autumn: "ใบไม้ร่วง",
  winter: "ฤดูหนาว",
};

export const seasonLabelTh = (season: Season): string => SEASON_NAMES_TH[season] ?? "ใบไม้ผลิ";

export function formatGrowMinutesTh(minutes: number): string {
  if (minutes < 60) return `${minutes} นาที`;
  const hours = minutes / 60;
  if (hours < 24) return `${hours} ชม.`;
  const days = hours / 24;
  return `${days} วันจริง`;
}

export function freshnessLabelTh(stage: string): { label: string; tone: "fresh" | "warn" | "rotten" } {
  if (stage === "rotten") return { label: "เน่าแล้ว", tone: "rotten" };
  if (stage === "downgraded") return { label: "เริ่มช้ำ (-1★)", tone: "warn" };
  return { label: "สดใหม่", tone: "fresh" };
}

export function describeItemTh(itemId: string): { nameTh: string; kind: "seed" | "crop" | "tool" | "fertilizer" | "fish" | "other" } {
  const crop = parseCropItem(itemId);
  if (crop) {
    const def = CROPS.find((c) => c.season === crop.season && c.slot === crop.slot);
    const baseName = def?.nameTh ?? crop.slot;
    return {
      nameTh: crop.kind === "seed" ? `เมล็ด${baseName}` : baseName,
      kind: crop.kind,
    };
  }
  const fert = parseFertilizerItem(itemId);
  if (fert) {
    return { nameTh: FERTILIZER_NAMES_TH[fert] ?? fert, kind: "fertilizer" };
  }
  const fish = parseFishItem(itemId);
  if (fish) {
    return { nameTh: FISH_BY_ID.get(itemId)?.name ?? itemId, kind: "fish" };
  }
  const res = parseResourceItem(itemId);
  if (res) {
    const names = { wood: "ไม้", stone: "หิน", fiber: "เส้นใยพืช" } as const;
    return { nameTh: names[res], kind: "other" };
  }
  if (itemId.startsWith("tool.")) {
    const [, toolKind = "", tier = "wood"] = itemId.split(".");
    const base = TOOL_NAMES_TH[toolKind];
    const tierTh = TOOL_TIERS_TH[tier] ?? "";
    return { nameTh: base ? `${base}${tierTh}` : itemId, kind: "tool" };
  }
  return { nameTh: itemId, kind: "other" };
}

export type DayPhase = "dawn" | "day" | "dusk" | "night";
export type ParticleMode = "none" | "rain" | "storm" | "snow" | "petals" | "leaves";

export interface AtmosphereState {
  phase: DayPhase;
  phaseLabelTh: string;
  clockText: string;
  ambientColor: number;
  ambientAlpha: number;
  lampGlowAlpha: number;
  seasonTintColor: number;
  seasonTintAlpha: number;
  particleMode: ParticleMode;
}

const SEASON_TINT: Record<Season, { color: number; alpha: number }> = {
  spring: { color: 0xf4ffd6, alpha: 0.03 },
  summer: { color: 0xffe49e, alpha: 0.05 },
  autumn: { color: 0xe89b4a, alpha: 0.09 },
  winter: { color: 0xaad4ff, alpha: 0.11 },
};

/**
 * คำนวณบรรยากาศกลางวัน/กลางคืน + ฤดูกาล + สภาพอากาศ
 * 1 วันเกม = 30 นาทีจริง (0..19 = กลางวัน 06:00–18:00, 20..29 = กลางคืน 18:00–02:00)
 */
export function computeAtmosphere(season: Season, minuteOfDay: number, weather: string): AtmosphereState {
  const m = Math.max(0, Math.min(29, Math.floor(Number.isFinite(minuteOfDay) ? minuteOfDay : 8)));

  // แปลงนาทีจริง (0..29) เป็นนาฬิกาในเกม (06:00 .. 01:20)
  const gameHourFloat = m < 20 ? 6 + (m / 20) * 12 : 18 + ((m - 20) / 10) * 8;
  const hh = Math.floor(gameHourFloat) % 24;
  const mm = Math.floor((gameHourFloat - Math.floor(gameHourFloat)) * 60);
  const clockText = `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;

  let phase: DayPhase = "day";
  let phaseLabelTh = "กลางวัน";
  let ambientColor = 0xfff8e6;
  let ambientAlpha = 0;
  let lampGlowAlpha = 0;

  if (m <= 2) {
    // รุ่งอรุณ 06:00–07:12
    phase = "dawn";
    phaseLabelTh = "รุ่งอรุณ";
    const t = 1 - m / 3;
    ambientColor = 0xffb380;
    ambientAlpha = Number((0.06 + t * 0.1).toFixed(3));
    lampGlowAlpha = Number((t * 0.35).toFixed(3));
  } else if (m >= 17 && m <= 19) {
    // ยามเย็น 16:12–18:00
    phase = "dusk";
    phaseLabelTh = "ยามเย็น";
    const t = (m - 16) / 3; // 0.33 .. 1.0
    ambientColor = 0xc95a2b;
    ambientAlpha = Number((0.14 + t * 0.22).toFixed(3));
    lampGlowAlpha = Number((0.35 + t * 0.55).toFixed(3));
  } else if (m >= 20) {
    // กลางคืน 18:00–02:00 (มืดชัดเจนเพื่อให้ไฟถนนสว่างอบอุ่น)
    phase = "night";
    phaseLabelTh = "กลางคืน";
    const depth = Math.min(1, (m - 19) / 3);
    ambientColor = 0x091330;
    ambientAlpha = Number((0.44 + depth * 0.22).toFixed(3));
    lampGlowAlpha = Number((0.88 + depth * 0.12).toFixed(3));
  }

  // ถ้าฝน/พายุตกตอนกลางวันให้บรรยากาศครึ้มเล็กน้อย
  if (phase === "day" && (weather === "rain" || weather === "storm")) {
    ambientColor = 0x4a607a;
    ambientAlpha = weather === "storm" ? 0.16 : 0.09;
    lampGlowAlpha = weather === "storm" ? 0.35 : 0.15;
  }

  let particleMode: ParticleMode = "none";
  if (weather === "storm") particleMode = "storm";
  else if (weather === "rain") particleMode = "rain";
  else if (weather === "snow") particleMode = "snow";
  else if (season === "spring") particleMode = "petals";
  else if (season === "autumn") particleMode = "leaves";

  const st = SEASON_TINT[season] ?? SEASON_TINT.spring;
  return {
    phase,
    phaseLabelTh,
    clockText,
    ambientColor,
    ambientAlpha,
    lampGlowAlpha,
    seasonTintColor: st.color,
    seasonTintAlpha: st.alpha,
    particleMode,
  };
}
