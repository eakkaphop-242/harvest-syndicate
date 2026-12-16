import type { Season } from "../../shared/items.js";
import type { CharacterAppearance } from "../../shared/protocol.js";
import { seasonLabelTh } from "./economy-model.js";

export type TownNpcId = "mint" | "mochi";

export interface TownNpcDef {
  id: TownNpcId;
  nameTh: string;
  roleTh: string;
  zone: string;
  homeX: number;
  homeY: number;
  /** จุดเดินวน (ถ้ามีมากกว่า 1 จุด NPC จะเดินเล่นตามเส้นทาง) */
  waypoints: ReadonlyArray<{ x: number; y: number }>;
  walkSpeedPxPerSec: number;
  appearance: CharacterAppearance;
  canOpenShop: boolean;
}

/**
 * Demo Town NPCs (stand-in appearances only — NOT final art).
 * Final NPC sprites & 4-emotion portraits are owned by the teammate's NPC art issues (e.g. #139)
 * and will drop into this data-driven definition once approved.
 */
export const TOWN_NPCS: readonly TownNpcDef[] = [
  {
    id: "mint",
    nameTh: "มิ้นท์",
    roleTh: "เจ้าของร้านเมล็ดพันธุ์",
    zone: "town-plaza",
    homeX: 208,
    homeY: 446,
    waypoints: [{ x: 208, y: 446 }],
    walkSpeedPxPerSec: 0,
    appearance: {
      gender: "female",
      skinTone: "fair",
      eyeColor: "green",
      hairStyle: "braid",
      hairColor: "auburn",
      headwear: "flowerCrown",
      glasses: "none",
      topStyle: "blouse",
      topColor: "green",
      bottomStyle: "skirt",
      bottomColor: "brown",
      shoeStyle: "shoes",
      shoeColor: "brown",
    },
    canOpenShop: true,
  },
  {
    id: "mochi",
    nameTh: "โมจิ",
    roleTh: "ชาวบ้านจัตุรัส · ลูกสาวมิ้นท์",
    zone: "town-plaza",
    homeX: 472,
    homeY: 736,
    waypoints: [
      { x: 472, y: 736 },
      { x: 668, y: 736 },
      { x: 668, y: 792 },
      { x: 472, y: 792 },
    ],
    walkSpeedPxPerSec: 44,
    appearance: {
      gender: "female",
      skinTone: "fair",
      eyeColor: "hazel",
      hairStyle: "bob",
      hairColor: "brown",
      headwear: "beret",
      glasses: "none",
      topStyle: "overalls",
      topColor: "rose",
      bottomStyle: "shorts",
      bottomColor: "blue",
      shoeStyle: "sneakers",
      shoeColor: "cream",
    },
    canOpenShop: false,
  },
];

const WEATHER_TH: Record<string, string> = {
  sunny: "แดดออกสดใส",
  rain: "ฝนตกชุ่มฉ่ำ (ไม่ต้องรดน้ำแปลงนะ!)",
  storm: "พายุฝนฟ้าคะนอง",
  snow: "หิมะตกเย็นสบาย",
};

export interface NpcDialogueView {
  npcId: TownNpcId;
  nameTh: string;
  roleTh: string;
  lines: string[];
  canOpenShop: boolean;
}

export function buildNpcDialogue(
  npcId: TownNpcId,
  ctx: { playerName: string; season: Season; todayWeather: string; tomorrowWeather?: string },
): NpcDialogueView {
  const npc = TOWN_NPCS.find((n) => n.id === npcId) ?? TOWN_NPCS[0]!;
  const seasonTh = seasonLabelTh(ctx.season);
  const weatherTh = WEATHER_TH[ctx.todayWeather] ?? "อากาศดี";
  const tomorrowTh = ctx.tomorrowWeather ? (WEATHER_TH[ctx.tomorrowWeather] ?? ctx.tomorrowWeather) : null;

  if (npc.id === "mint") {
    const seasonalTip =
      ctx.season === "winter"
        ? "ฤดูหนาวราคาผักลดลงนิดหน่อย แต่อย่าลืมปลูกผักหน้าหนาวไว้หมุนเงินนะ"
        : `ช่วงฤดู${seasonTh}แบบนี้ ผักโตไวกำลังขายดีเลยล่ะ!`;
    return {
      npcId: "mint",
      nameTh: npc.nameTh,
      roleTh: npc.roleTh,
      lines: [
        `อ้าว ${ctx.playerName}! วันนี้${weatherTh}เลยนะ แปลงผักที่ซอยฟาร์ม 1 เป็นยังไงบ้าง?`,
        `${seasonalTip} ถ้าอยากซื้อเมล็ดพันธุ์ใหม่หรือเอาผักสดมาขายให้ฉัน กดเปิดร้านได้เลยนะ`,
      ],
      canOpenShop: true,
    };
  }

  const forecastLine = tomorrowTh
    ? `แอบฟังแม่มิ้นท์คุยกับคนแถวศาลากลางมา เห็นว่าพรุ่งนี้จะ${tomorrowTh}ด้วยล่ะ!`
    : "ถ้าเดินไปทางทิศใต้จะเจอท่าเรือกับชายหาดด้วยนะ ลมทะเลเย็นมากเลย!";

  return {
    npcId: "mochi",
    nameTh: npc.nameTh,
    roleTh: npc.roleTh,
    lines: [
      `สวัสดี ${ctx.playerName}! โมจิกำลังเดินดูน้ำพุกลางจัตุรัสอยู่พอดีเลย`,
      forecastLine,
    ],
    canOpenShop: false,
  };
}
