import { CROPS } from "../../shared/crops.js";
import { FISH_ROSTER } from "../../shared/fishing.js";
import { parseCropItem, parseFertilizerItem, parseFishItem, parseResourceItem } from "../../shared/items.js";
import type { Ack } from "../../shared/protocol.js";
import type { FacingDir } from "./character-sprite-baker.js";
import type { StoresSnapshot } from "./economy-model.js";

export type BackpackSlot = {
  slot: number;
  itemId: string;
  qty: number;
  star: number | null;
  freshness: string | null;
};

export type BagItem = BackpackSlot;

export type CharacterHudSnapshot = {
  cash: number;
  stamina: { current: number; max: number };
  backpack: BackpackSlot[];
  stores?: StoresSnapshot;
};

export type WorldClockSnapshot = {
  season: string;
  dayOfMonth?: number;
  dayInSeason?: number;
  month?: number;
  year: number;
  minuteOfDay?: number;
  isNight?: boolean;
  weather: Array<{ day: number; weather: string }>;
};

export type FarmTileView = {
  tx: number;
  ty: number;
  cropId: string | null;
  watered: boolean;
  progress: number;
  ready: boolean;
  withered: boolean;
  fertilizer?: string | null;
};

export type ItemDisplay = {
  label: string;
  icon: string;
  kind: "tool" | "seed" | "crop" | "fertilizer" | "fish" | "other";
  cropSlug?: string;
  toolSprite?: { col: number; row: number };
  spriteUrl?: string;
};

const TOOL_LABELS: Record<string, { label: string; icon: string; col: number }> = {
  hoe: { label: "จอบ", icon: "⛏️", col: 0 },
  wateringCan: { label: "บัวรดน้ำ", icon: "💧", col: 1 },
  axe: { label: "ขวาน", icon: "🪓", col: 2 },
  pickaxe: { label: "อีเต้อ", icon: "⚒️", col: 3 },
  scythe: { label: "เคียว", icon: "🌾", col: 4 },
};

const TOOL_TIER_ROW: Record<string, { label: string; row: number }> = {
  wood: { label: "ไม้", row: 0 },
  copper: { label: "ทองแดง", row: 1 },
  iron: { label: "เหล็ก", row: 2 },
  gold: { label: "ทอง", row: 3 },
  iridium: { label: "อิริเดียม", row: 4 },
};

const FERT_LABELS: Record<string, { label: string; icon: string }> = {
  compost: { label: "ปุ๋ยหมัก", icon: "🌱" },
  manure: { label: "ปุ๋ยคอก", icon: "🟤" },
  fishEmulsion: { label: "ปุ๋ยปลา", icon: "🐟" },
};

const CROP_BY_ID = new Map(CROPS.map((c) => [c.id, c]));
const FISH_BY_ID = new Map(FISH_ROSTER.map((f) => [f.itemId, f]));

export function cropSlugFromId(cropId: string): string | null {
  const def = CROP_BY_ID.get(cropId);
  if (!def) return null;
  return def.nameEn.toLowerCase().replace(/\s+/g, "-");
}

export function describeItem(itemId: string): ItemDisplay {
  if (itemId.startsWith("tool.")) {
    const [, kind = "", tier = "wood"] = itemId.split(".");
    const t = TOOL_LABELS[kind];
    const tr = TOOL_TIER_ROW[tier] ?? TOOL_TIER_ROW.wood;
    return {
      label: t ? `${t.label}${tr.label}` : itemId,
      icon: t?.icon ?? "🔧",
      kind: "tool",
      toolSprite: t ? { col: t.col, row: tr.row } : undefined,
    };
  }
  const crop = parseCropItem(itemId);
  if (crop) {
    const def = CROP_BY_ID.get(`crop.${crop.season}.${crop.slot}`);
    const slug = def ? def.nameEn.toLowerCase().replace(/\s+/g, "-") : undefined;
    if (crop.kind === "seed") {
      return { label: def ? `เมล็ด${def.nameTh}` : "เมล็ดพันธุ์", icon: "🌰", kind: "seed", cropSlug: slug };
    }
    return { label: def?.nameTh ?? itemId, icon: "🥬", kind: "crop", cropSlug: slug };
  }
  const fert = parseFertilizerItem(itemId);
  if (fert) {
    const f = FERT_LABELS[fert];
    return {
      label: f?.label ?? "ปุ๋ย",
      icon: f?.icon ?? "🧪",
      kind: "fertilizer",
      spriteUrl: fert === "compost" ? "/game/sprites/items/compost-bag.png" : undefined,
    };
  }
  if (parseFishItem(itemId)) {
    const def = FISH_BY_ID.get(itemId);
    const slug = itemId.slice("fish.".length);
    return {
      label: def?.name ?? itemId,
      icon: "🐟",
      kind: "fish",
      spriteUrl: `/game/sprites/items/fish/${slug}.png`,
    };
  }
  const res = parseResourceItem(itemId);
  if (res) {
    const RES_META = {
      wood: { label: "ไม้", icon: "🪵", spriteUrl: "/game/sprites/nature/tree-stump.png" },
      stone: { label: "หิน", icon: "🪨", spriteUrl: "/game/sprites/nature/stone-small.png" },
      fiber: { label: "เส้นใยพืช", icon: "🌿", spriteUrl: "/game/sprites/nature/weeds.png" },
    } as const;
    const m = RES_META[res];
    return { label: m.label, icon: m.icon, kind: "other", spriteUrl: m.spriteUrl };
  }
  return { label: itemId, icon: "📦", kind: "other" };
}

export function frontTileOf(x: number, y: number, facing: FacingDir): { tileX: number; tileY: number } {
  const tx = Math.floor(x / 32);
  const ty = Math.floor((y - 1e-3) / 32);
  switch (facing) {
    case "up":
      return { tileX: tx, tileY: ty - 1 };
    case "down":
      return { tileX: tx, tileY: ty + 1 };
    case "left":
      return { tileX: tx - 1, tileY: ty };
    case "right":
      return { tileX: tx + 1, tileY: ty };
  }
}

export type PlannedAction =
  | { type: "inventory.pickup"; payload: { tileX: number; tileY: number } }
  | { type: "farm.harvest"; payload: { tileX: number; tileY: number } }
  | { type: "farm.till"; payload: { tileX: number; tileY: number } }
  | { type: "farm.water"; payload: { tileX: number; tileY: number } }
  | { type: "farm.plant"; payload: { tileX: number; tileY: number; itemId: string } }
  | { type: "farm.fertilize"; payload: { tileX: number; tileY: number; itemId: string } }
  | { type: "foraging.clear"; payload: { tileX: number; tileY: number } };

export type TargetTileHighlight = {
  mode: "none" | "farm" | "interact";
  tiles: Array<{ tileX: number; tileY: number }>;
};

/**
 * ช่องเป้าหมายตามระดับเครื่องมือ (Stardew / Harvest Moon standard):
 * - จอบ & บัวรดน้ำ: wood 1×1 · copper 1×3 · iron 1×5 · gold 3×3 · iridium 3×6
 * - เมล็ด / ปุ๋ย / ขวาน / อีเต้อ / เคียว: 1×1
 */
export function toolAoEOffsets(itemId: string, facing: FacingDir): Array<{ dx: number; dy: number }> {
  if (!itemId.startsWith("tool.")) return [{ dx: 0, dy: 0 }];
  const [, kind = "", tier = "wood"] = itemId.split(".");
  if (kind !== "hoe" && kind !== "wateringCan") return [{ dx: 0, dy: 0 }];

  const fwd =
    facing === "up"
      ? { x: 0, y: -1 }
      : facing === "down"
        ? { x: 0, y: 1 }
        : facing === "left"
          ? { x: -1, y: 0 }
          : { x: 1, y: 0 };
  const side = { x: -fwd.y, y: fwd.x };

  const rect = (length: number, halfWidth: number) => {
    const out: Array<{ dx: number; dy: number }> = [];
    for (let f = 0; f < length; f++) {
      for (let s = -halfWidth; s <= halfWidth; s++) {
        out.push({ dx: fwd.x * f + side.x * s, dy: fwd.y * f + side.y * s });
      }
    }
    return out;
  };

  switch (tier) {
    case "copper": return rect(3, 0);
    case "iron": return rect(5, 0);
    case "gold": return rect(3, 1);
    case "iridium": return rect(6, 1);
    default: return [{ dx: 0, dy: 0 }];
  }
}

export function getActionTargetTiles(
  selectedItemId: string | null,
  facing: FacingDir,
  front: { tileX: number; tileY: number },
  tile: FarmTileView | null,
  hasGroundItem: boolean,
): TargetTileHighlight {
  if (hasGroundItem || (tile?.ready && !tile.withered)) {
    return { mode: "interact", tiles: [front] };
  }
  if (!selectedItemId) return { mode: "none", tiles: [] };
  const actionable =
    selectedItemId.startsWith("tool.") ||
    selectedItemId.startsWith("seed.") ||
    selectedItemId.startsWith("fertilizer.");
  if (!actionable) return { mode: "none", tiles: [] };

  const offsets = toolAoEOffsets(selectedItemId, facing);
  return {
    mode: "farm",
    tiles: offsets.map((o) => ({ tileX: front.tileX + o.dx, tileY: front.tileY + o.dy })),
  };
}

export function resolvePrimaryAction(
  selectedItemId: string | null,
  target: { tileX: number; tileY: number },
  tile: FarmTileView | null,
  hasGroundItem: boolean,
): PlannedAction | null {
  if (hasGroundItem) {
    return { type: "inventory.pickup", payload: target };
  }
  if (tile?.ready || tile?.withered) {
    return { type: "farm.harvest", payload: target };
  }
  if (!selectedItemId) return null;
  if (selectedItemId.startsWith("tool.hoe.")) {
    return { type: "farm.till", payload: target };
  }
  if (selectedItemId.startsWith("tool.wateringCan.")) {
    return { type: "farm.water", payload: target };
  }
  if (
    selectedItemId.startsWith("tool.axe.") ||
    selectedItemId.startsWith("tool.pickaxe.") ||
    selectedItemId.startsWith("tool.scythe.")
  ) {
    return { type: "foraging.clear", payload: target };
  }
  const crop = parseCropItem(selectedItemId);
  if (crop?.kind === "seed") {
    return { type: "farm.plant", payload: { ...target, itemId: selectedItemId } };
  }
  if (parseFertilizerItem(selectedItemId)) {
    return { type: "farm.fertilize", payload: { ...target, itemId: selectedItemId } };
  }
  return null;
}

const SEASON_TH: Record<string, string> = {
  spring: "ใบไม้ผลิ",
  summer: "ฤดูร้อน",
  autumn: "ใบไม้ร่วง",
  winter: "ฤดูหนาว",
};

const WEATHER_TH: Record<string, string> = {
  sunny: "☀️ แดดออก",
  rain: "🌧️ ฝนตก",
  storm: "⛈️ พายุ",
  snow: "❄️ หิมะตก",
};

export function formatWorldClock(world: WorldClockSnapshot | null): string {
  if (!world) return "";
  const season = SEASON_TH[world.season] ?? world.season;
  const day = world.dayOfMonth ?? world.dayInSeason ?? 1;
  const todayWeather = world.weather[0]?.weather ?? "sunny";
  const weather = WEATHER_TH[todayWeather] ?? todayWeather;
  return `ฤดู${season} · วันที่ ${day} · ${weather}`;
}

const ACK_ERRORS_TH: Record<string, string> = {
  "farm.not_enough_stamina": "Stamina ไม่พอ พักสักครู่หรือกินอาหาร",
  "farm.no_permission": "ทำได้เฉพาะแปลงฟาร์มของคุณ",
  "farm.invalid_tile": "ทำรายการบนช่องนี้ไม่ได้ (ลองพรวนดินหรือขยับตำแหน่ง)",
  "farm.not_ready": "พืชยังไม่สุกพร้อมเก็บ",
  "farm.wrong_season": "เมล็ดนี้ปลูกไม่ได้ในฤดูนี้",
  "farm.out_of_range": "เดินเข้าไปใกล้แปลงอีกนิด",
  "farm.no_item": "ไม่มีไอเทมนี้ในกระเป๋า",
  "farm.already_fertilized": "ช่องนี้ใส่ปุ๋ยรอบนี้ไปแล้ว",
  "farm.cooldown": "รอสักครู่ก่อนทำรายการถัดไป",
  "farm.backpack_full": "กระเป๋าเต็มแล้ว เก็บของเข้าคลังก่อน",
  "farm.land_locked": "โซนที่ดินนี้ยังไม่ปลดล็อก — ไปที่ร้านมิ้นท์เพื่อขยายที่ดิน (B6)",
  "inventory.nothing_here": "ไม่มีของตกบนพื้นตรงนี้",
  "inventory.reserved": "ของกองนี้ยังติดสิทธิ์เจ้าของแปลง",
  "foraging.no_node": "ไม่มีตอไม้ หิน หรือกอหญ้าให้เก็บตรงช่องนี้",
  "foraging.wrong_tool": "ต้องใช้เครื่องมือให้ตรงชนิด (ขวาน=ตอไม้ · อีเต้อ=หิน · เคียว=หญ้า)",
};

export function formatAckToast(ack: Ack): { text: string; isError: boolean } | null {
  if (ack.name === "movement.move") return null;
  if (ack.ok) {
    switch (ack.name) {
      case "farm.till":
        return { text: "พรวนดินแล้ว", isError: false };
      case "farm.plant":
        return { text: "หว่านเมล็ดแล้ว", isError: false };
      case "farm.water":
        return { text: "รดน้ำแล้ว", isError: false };
      case "farm.fertilize":
        return { text: "ใส่ปุ๋ยแล้ว", isError: false };
      case "farm.harvest":
        return { text: "เก็บเกี่ยวสำเร็จ!", isError: false };
      case "inventory.pickup":
        return { text: "เก็บของใส่กระเป๋าแล้ว", isError: false };
      case "foraging.clear":
        return { text: "เก็บทรัพยากรเข้ากระเป๋าแล้ว!", isError: false };
      default:
        return null;
    }
  }
  const msg = (ack.code && ACK_ERRORS_TH[ack.code]) || ack.code || "ทำรายการไม่สำเร็จ";
  return { text: msg, isError: true };
}
