import { BALANCE } from "./balance-config.js";

/**
 * ทักษะการทำฟาร์ม (E1) — ฟังก์ชันล้วนใช้ร่วม server/client
 * หมายเหตุ: เลเวลสูงสุดและเส้นโค้ง EXP เป็นค่าตั้งต้นสำหรับ playtest (ปรับจูนได้)
 * โบนัสโอกาสดาว 2★/5★ อ่านจาก `BALANCE.crops.skillStarBonusAtMax` โดยตรง
 */
export const FARMING_SKILL_MAX_LEVEL = 10;

/** EXP สะสมขั้นต่ำของแต่ละเลเวล (index 0 = Lv.0, index 10 = Lv.10) */
export const FARMING_XP_THRESHOLDS: readonly number[] = [
  0, 30, 80, 160, 280, 450, 680, 980, 1360, 1840, 2440,
];

export const FARMING_ACTION_XP = {
  till: 2,
  water: 2,
  plant: 4,
  harvest: 12,
} as const;

export type FarmingActionXpKind = keyof typeof FARMING_ACTION_XP;

export interface FarmingSkillView {
  level: number;
  maxLevel: number;
  xp: number;
  currentLevelXp: number;
  nextLevelXp: number | null;
  /** สัดส่วน 0..1 สำหรับส่งเข้า `rollHarvest` (เลเวล ÷ เลเวลสูงสุด) */
  skillProgress: number;
  /** โบนัสโอกาสดาว 2★ (%) ณ เลเวลปัจจุบัน */
  star2BonusPct: number;
  /** โบนัสโอกาสดาว 5★ (%) ณ เลเวลปัจจุบัน */
  star5BonusPct: number;
}

export function farmingSkillFromXp(rawXp: number): FarmingSkillView {
  const xp = Math.max(0, Math.floor(Number.isFinite(rawXp) ? rawXp : 0));
  let level = 0;
  for (let lv = FARMING_SKILL_MAX_LEVEL; lv >= 0; lv--) {
    if (xp >= FARMING_XP_THRESHOLDS[lv]!) {
      level = lv;
      break;
    }
  }
  const currentLevelXp = FARMING_XP_THRESHOLDS[level]!;
  const nextLevelXp = level < FARMING_SKILL_MAX_LEVEL ? FARMING_XP_THRESHOLDS[level + 1]! : null;
  const skillProgress = level / FARMING_SKILL_MAX_LEVEL;
  const star2BonusPct = Number((BALANCE.crops.skillStarBonusAtMax.star2 * skillProgress * 100).toFixed(1));
  const star5BonusPct = Number((BALANCE.crops.skillStarBonusAtMax.star5 * skillProgress * 100).toFixed(1));

  return {
    level,
    maxLevel: FARMING_SKILL_MAX_LEVEL,
    xp,
    currentLevelXp,
    nextLevelXp,
    skillProgress,
    star2BonusPct,
    star5BonusPct,
  };
}

export const SKILL_IDS = ["farming", "fishing", "foraging", "mining", "stealth", "defense"] as const;
export type SkillId = (typeof SKILL_IDS)[number];

export interface SkillSummaryView {
  skill: SkillId;
  nameTh: string;
  hintTh: string;
  level: number;
  maxLevel: number;
  xp: number;
  currentLevelXp: number;
  nextLevelXp: number | null;
}

export const SKILL_META: Record<SkillId, { nameTh: string; hintTh: string }> = {
  farming: { nameTh: "ทำฟาร์ม", hintTh: "พรวน/รดน้ำ +2 · หว่าน +4 · เก็บเกี่ยว +12 EXP" },
  fishing: { nameTh: "ตกปลา", hintTh: "ตกปลาสำเร็จ +15 EXP (ปลาระดับสูงได้เพิ่ม)" },
  foraging: { nameTh: "ของป่า & ตัดไม้", hintTh: "ตัดไม้ด้วยขวาน +10 · เกี่ยวหญ้าด้วยเคียว +5 EXP" },
  mining: { nameTh: "ขุดแร่ & ทุบหิน", hintTh: "ทุบหินด้วยอีเต้อ +12 EXP" },
  stealth: { nameTh: "ลอบเร้น", hintTh: "เริ่มร่ายขโมย +10 EXP" },
  defense: { nameTh: "ป้องกันตัว", hintTh: "หวดไล่ผู้บุกรุก +12 EXP" },
};

export function skillSummaryFromXp(skill: SkillId, rawXp: number): SkillSummaryView {
  const base = farmingSkillFromXp(rawXp);
  const meta = SKILL_META[skill];
  return {
    skill,
    nameTh: meta.nameTh,
    hintTh: meta.hintTh,
    level: base.level,
    maxLevel: base.maxLevel,
    xp: base.xp,
    currentLevelXp: base.currentLevelXp,
    nextLevelXp: base.nextLevelXp,
  };
}
