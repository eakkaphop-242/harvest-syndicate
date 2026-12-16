import { CROPS } from "./crops.js";
import { cropItemId, seedItemId, type CropSlot, type Season } from "./items.js";

/**
 * ระบบการ์ดคำขอ NPC (F10 — docs/game-design/25-npc-daily-requests-and-dialogue.md)
 * - ทุกการ์ดมีเรื่องราวเฉพาะตัว (`storyAsk` / `storyDone`) ห้ามบทพูดแห้ง
 * - ช่องของผูกกับผักประจำฤดูจริง (`crop.<season>.<slot>`)
 * - รางวัล = เงิน + ความสนิท + ของตามอาชีพ NPC (ไม่ให้พลัง/ไม่เพิ่ม Stamina)
 */
export type QuestNpcId = "mint" | "mochi";

export interface QuestCardTemplate {
  id: string;
  npcId: QuestNpcId;
  titleTh: string;
  wantSlot: CropSlot;
  wantQty: number;
  rewardGold: number;
  rewardAffinity: number;
  /** ของตามอาชีพ NPC (เช่น มิ้นท์ให้เมล็ดพันธุ์ประจำฤดู) */
  rewardSeedSlot?: CropSlot;
  rewardSeedQty?: number;
  expireHours: number;
  storyAsk: (cropName: string, qty: number, playerName: string) => string;
  storyDone: (cropName: string, playerName: string) => string;
}

export const QUEST_CONFIG = {
  maxActiveQuests: 2,
  /** โอกาสที่ NPC จะมีคำขอเมื่อคุย (ค่าตั้งต้นสำหรับ playtest) */
  offerChance: 0.65,
  /** ช่วงพักต่อ NPC หลังจบทอย/จบเควส (นาทีจริง) — กันสแปมคุยรีโรล */
  npcCooldownMinutes: 5,
} as const;

export const AFFINITY_TIERS: ReadonlyArray<{ minPoints: number; labelTh: string }> = [
  { minPoints: 0, labelTh: "คนรู้จัก" },
  { minPoints: 20, labelTh: "เพื่อนบ้าน" },
  { minPoints: 50, labelTh: "เพื่อนสนิท" },
  { minPoints: 100, labelTh: "คนรู้ใจ" },
  { minPoints: 180, labelTh: "ครอบครัวหมู่บ้าน" },
];

export function affinityTierLabel(points: number): { level: number; labelTh: string; nextPoints: number | null } {
  const p = Math.max(0, Math.floor(points));
  let idx = 0;
  for (let i = AFFINITY_TIERS.length - 1; i >= 0; i--) {
    if (p >= AFFINITY_TIERS[i]!.minPoints) {
      idx = i;
      break;
    }
  }
  return {
    level: idx + 1,
    labelTh: AFFINITY_TIERS[idx]!.labelTh,
    nextPoints: idx + 1 < AFFINITY_TIERS.length ? AFFINITY_TIERS[idx + 1]!.minPoints : null,
  };
}

export const QUEST_CARDS: readonly QuestCardTemplate[] = [
  {
    id: "M01",
    npcId: "mint",
    titleTh: "ตัวอย่างผักสดหน้าร้านมิ้นท์",
    wantSlot: "fast",
    wantQty: 3,
    rewardGold: 45,
    rewardAffinity: 10,
    rewardSeedSlot: "fast",
    rewardSeedQty: 2,
    expireHours: 24,
    storyAsk: (crop, qty, player) =>
      `${player}! วันนี้ลูกค้าถามหาตัวอย่าง${crop}สดๆ จากแปลงจริงเยอะเลย ช่วยแบ่ง${crop}ให้ฉันสัก ${qty} ชิ้นไปวางโชว์หน้าร้านหน่อยได้ไหม? เดี๋ยวฉันแถมเมล็ดให้ด้วยนะ`,
    storyDone: (crop, player) =>
      `โอ้โห ${crop}สวยสดมากเลย ${player}! วางหน้าร้านแบบนี้ลูกค้าต้องติดใจแน่ๆ อ่ะ นี่ค่าน้ำใจกับเมล็ดพันธุ์แถมนะ!`,
  },
  {
    id: "M02",
    npcId: "mint",
    titleTh: "หม้อซุปมื้อเย็นของบ้านมิ้นท์",
    wantSlot: "medium",
    wantQty: 2,
    rewardGold: 85,
    rewardAffinity: 14,
    rewardSeedSlot: "fast",
    rewardSeedQty: 3,
    expireHours: 36,
    storyAsk: (crop, qty, player) =>
      `เย็นนี้โมจิบ่นอยากกินซุป${crop}ฝีมือแม่ แต่ของในครัวฉันดันหมดพอดี ${player}พอจะมี${crop}สัก ${qty} ชิ้นไหมจ๊ะ?`,
    storyDone: (crop, player) =>
      `ขอบคุณมากเลยนะ ${player}! ได้${crop}สดๆ แบบนี้คืนนี้โมจิต้องกินหมดชามแน่ๆ รับค่าน้ำใจกับเมล็ดพันธุ์ไปปลูกต่อนะ!`,
  },
  {
    id: "M03",
    npcId: "mint",
    titleTh: "ตะกร้าของฝากให้แม่จูน",
    wantSlot: "regrow",
    wantQty: 3,
    rewardGold: 110,
    rewardAffinity: 16,
    rewardSeedSlot: "medium",
    rewardSeedQty: 1,
    expireHours: 48,
    storyAsk: (crop, qty, player) =>
      `ฉันกำลังจัดตะกร้าของฝากเอาไปให้แม่จูนที่บ้าน อยากใส่${crop}สดๆ สัก ${qty} ชิ้น ถ้า${player}เก็บเกี่ยวพอดีเอามาฝากฉันหน่อยนะ`,
    storyDone: (crop, player) =>
      `แม่จูนต้องยิ้มแก้มปริแน่เลยที่ได้เห็น${crop}ชุดนี้ ขอบใจนะ ${player} นี่รางวัลเล็กๆ น้อยๆ จากร้านฉันจ้า`,
  },
  {
    id: "K01",
    npcId: "mochi",
    titleTh: "การบ้านวาดรูปผักของโมจิ",
    wantSlot: "fast",
    wantQty: 2,
    rewardGold: 40,
    rewardAffinity: 12,
    expireHours: 24,
    storyAsk: (crop, qty, player) =>
      `พี่${player}! โมจิมีการบ้านวาดรูป${crop}จากของจริง แต่โมจิยังไม่มีแบบเลย ขอ${crop}สัก ${qty} ชิ้นมาตั้งเป็นแบบวาดรูปได้ไหมคะ?`,
    storyDone: (crop, player) =>
      `เย้! ${crop}อันนี้สวยมากเลย เดี๋ยวโมจิวาดเสร็จจะเอามาอวดพี่${player}คนแรกเลยนะ นี่ค่าขนมที่โมจิหยอดกระปุกไว้ให้ค่ะ!`,
  },
  {
    id: "K02",
    npcId: "mochi",
    titleTh: "ปิกนิกเล็กๆ ข้างน้ำพุ",
    wantSlot: "medium",
    wantQty: 1,
    rewardGold: 65,
    rewardAffinity: 14,
    expireHours: 36,
    storyAsk: (crop, qty, player) =>
      `เดี๋ยวโมจิจะจัดปิกนิกตุ๊กตาข้างน้ำพุ อยากมี${crop}สดๆ สัก ${qty} ชิ้นวางบนผ้าปู พี่${player}ช่วยแบ่งให้โมจิหน่อยได้ไหมคะ?`,
    storyDone: (crop, player) =>
      `ว้าว ขอบคุณค่ะพี่${player}! ตุ๊กตาของโมจิต้องชอบ${crop}อันนี้แน่เลย เอาเหรียญนำโชคของโมจิไปเก็บไว้นะคะ!`,
  },
];

export interface ResolvedQuestOffer {
  cardId: string;
  npcId: QuestNpcId;
  titleTh: string;
  wantItemId: string;
  wantCropNameTh: string;
  wantQty: number;
  rewardGold: number;
  rewardAffinity: number;
  rewardItemId: string | null;
  rewardItemQty: number;
  expireHours: number;
  storyAsk: string;
  storyDone: string;
}

export function resolveQuestCard(card: QuestCardTemplate, season: Season, playerName: string): ResolvedQuestOffer {
  const crop = CROPS.find((c) => c.season === season && c.slot === card.wantSlot);
  const cropName = crop?.nameTh ?? card.wantSlot;
  return {
    cardId: card.id,
    npcId: card.npcId,
    titleTh: card.titleTh,
    wantItemId: cropItemId(season, card.wantSlot),
    wantCropNameTh: cropName,
    wantQty: card.wantQty,
    rewardGold: card.rewardGold,
    rewardAffinity: card.rewardAffinity,
    rewardItemId: card.rewardSeedSlot ? seedItemId(season, card.rewardSeedSlot) : null,
    rewardItemQty: card.rewardSeedQty ?? 0,
    expireHours: card.expireHours,
    storyAsk: card.storyAsk(cropName, card.wantQty, playerName),
    storyDone: card.storyDone(cropName, playerName),
  };
}

/** สุ่มเลือกการ์ด 1 ใบของ NPC ตัวนั้น โดยตัดใบล่าสุดออกเพื่อไม่ให้ซ้ำติดกัน */
export function pickQuestCard(
  npcId: QuestNpcId,
  lastCardId: string | null,
  rng: () => number = Math.random,
): QuestCardTemplate | null {
  const pool = QUEST_CARDS.filter((c) => c.npcId === npcId);
  if (pool.length === 0) return null;
  const filtered = pool.length > 1 && lastCardId ? pool.filter((c) => c.id !== lastCardId) : pool;
  const idx = Math.floor(Math.min(0.999999, Math.max(0, rng())) * filtered.length);
  return filtered[idx] ?? filtered[0] ?? null;
}
