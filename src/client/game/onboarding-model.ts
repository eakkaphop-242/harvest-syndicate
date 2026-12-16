import type { Ack } from "../../shared/protocol.js";

export type OnboardingStepId =
  | "till_and_plant"
  | "water_crop"
  | "visit_plaza"
  | "harvest_or_ship";

export type OnboardingStepMeta = {
  id: OnboardingStepId;
  title: string;
  hint: string;
};

export const STARTER_STEPS: readonly OnboardingStepMeta[] = [
  {
    id: "till_and_plant",
    title: "พรวนดินและหว่านเมล็ดแรก",
    hint: "ไปซอยฟาร์ม 1 (ตะวันออก) ใช้จอบ [1] แล้วหว่านเมล็ด [6] ด้วย Space / คลิกซ้าย",
  },
  {
    id: "water_crop",
    title: "รดน้ำแปลงที่ปลูก",
    hint: "เลือกบัวรดน้ำ [2] แล้วกด Space / คลิกซ้ายที่ช่องเมล็ด",
  },
  {
    id: "visit_plaza",
    title: "เดินสำรวจจัตุรัสกลางเมือง",
    hint: "เดินข้ามสะพานไปจัตุรัสกลางเมือง หรือกด M ดูแผนที่",
  },
  {
    id: "harvest_or_ship",
    title: "เก็บเกี่ยวหรือส่ง Shipping Bin",
    hint: "กดคลิกขวา / F หน้าพืชสุก หรือฝากของลงกล่องส่งสินค้า",
  },
];

export type OnboardingState = {
  introDone: boolean;
  checklistDismissed: boolean;
  checklistCollapsed: boolean;
  completed: Record<OnboardingStepId, boolean>;
};

export type IntroBeat = {
  speaker: string;
  role: string;
  body: string;
  tip: string;
};

export function buildMintIntroBeats(playerName: string): IntroBeat[] {
  const safeName = playerName.trim() || "ชาวสวนหน้าใหม่";
  return [
    {
      speaker: "มิ้นท์",
      role: "เจ้าของร้านเมล็ดพันธุ์",
      body: `ยินดีต้อนรับสู่หมู่บ้านนะ ${safeName}! ฉันมิ้นท์ เจ้าของร้านเมล็ดพันธุ์กลางจัตุรัส เห็นว่าเพิ่งย้ายเข้ามาดูแลแปลงที่ซอยฟาร์ม 1 ฝั่งตะวันออกใช่ไหมล่ะ`,
      tip: "เปิดแผนที่หมู่บ้านได้ทุกเมื่อด้วยปุ่ม M หรือคลิกมินิแมพมุมซ้ายบน",
    },
    {
      speaker: "มิ้นท์",
      role: "เจ้าของร้านเมล็ดพันธุ์",
      body: "ฉันเตรียมเครื่องมือไม้ครบชุด 5 ชิ้น กับเมล็ดพันธุ์ประจำฤดูไว้ในแถบเครื่องมือด้านล่างให้แล้วนะ กดเลข 1–0 หรือหมุนลูกกลิ้งเมาส์สลับของได้เลย!",
      tip: "เดินด้วย WASD / คลิกพื้น · กด Shift ค้างเพื่อวิ่งเร็ว (ระวังหลอด Stamina มุมขวาล่างนะ!)",
    },
    {
      speaker: "มิ้นท์",
      role: "เจ้าของร้านเมล็ดพันธุ์",
      body: "ลองเดินข้ามสะพานไปซอยฟาร์ม 1 เพื่อพรวนดิน หว่านเมล็ด และรดน้ำดูสิ ถ้าอยากซื้อเมล็ดเพิ่มหรือขายผลผลิต แวะมาหาฉันที่ร้านเมล็ดกลางจัตุรัสได้ทุกวันเลย!",
      tip: "ใช้เครื่องมือ: Space หรือ คลิกซ้ายใกล้ตัว · เก็บเกี่ยว/เก็บของ: คลิกขวา หรือ F",
    },
  ];
}

export function createDefaultOnboardingState(): OnboardingState {
  return {
    introDone: false,
    checklistDismissed: false,
    checklistCollapsed: false,
    completed: {
      till_and_plant: false,
      water_crop: false,
      visit_plaza: false,
      harvest_or_ship: false,
    },
  };
}

export function countCompletedSteps(state: OnboardingState): number {
  return STARTER_STEPS.reduce((acc, s) => acc + (state.completed[s.id] ? 1 : 0), 0);
}

export function isOnboardingComplete(state: OnboardingState): boolean {
  return countCompletedSteps(state) === STARTER_STEPS.length;
}

export function nextPendingStepId(state: OnboardingState): OnboardingStepId | null {
  for (const s of STARTER_STEPS) {
    if (!state.completed[s.id]) return s.id;
  }
  return null;
}

export function applyOnboardingAck(state: OnboardingState, ack: Ack): OnboardingState {
  if (!ack.ok) return state;
  let step: OnboardingStepId | null = null;
  if (ack.name === "farm.plant") step = "till_and_plant";
  else if (ack.name === "farm.water") step = "water_crop";
  else if (ack.name === "farm.harvest" || ack.name === "inventory.deposit") step = "harvest_or_ship";

  if (!step || state.completed[step]) return state;
  return {
    ...state,
    completed: {
      ...state.completed,
      [step]: true,
    },
  };
}

export function applyOnboardingZone(
  state: OnboardingState,
  zone: string,
  previousZone: string,
): OnboardingState {
  // Complete "visit_plaza" when walking into town-plaza from another zone (or after planting/watering)
  const visitedPlaza =
    zone === "town-plaza" &&
    (Boolean(previousZone && previousZone !== "town-plaza") ||
      state.completed.till_and_plant ||
      state.completed.water_crop);
  if (!visitedPlaza || state.completed.visit_plaza) return state;
  return {
    ...state,
    completed: {
      ...state.completed,
      visit_plaza: true,
    },
  };
}

const STORAGE_PREFIX = "hs_onboarding_v1:";

export function loadOnboardingState(characterName: string): OnboardingState {
  const fallback = createDefaultOnboardingState();
  if (typeof localStorage === "undefined" || !characterName) return fallback;
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${characterName}`);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<OnboardingState>;
    return {
      introDone: Boolean(parsed.introDone),
      checklistDismissed: Boolean(parsed.checklistDismissed),
      checklistCollapsed: Boolean(parsed.checklistCollapsed),
      completed: {
        till_and_plant: Boolean(parsed.completed?.till_and_plant),
        water_crop: Boolean(parsed.completed?.water_crop),
        visit_plaza: Boolean(parsed.completed?.visit_plaza),
        harvest_or_ship: Boolean(parsed.completed?.harvest_or_ship),
      },
    };
  } catch {
    return fallback;
  }
}

export function saveOnboardingState(characterName: string, state: OnboardingState): void {
  if (typeof localStorage === "undefined" || !characterName) return;
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${characterName}`, JSON.stringify(state));
  } catch {
    // Ignore quota/storage errors
  }
}
