import { and, eq, sql } from "drizzle-orm";
import {
  FARMING_ACTION_XP,
  farmingSkillFromXp,
  type FarmingActionXpKind,
  type FarmingSkillView,
} from "../../../shared/skills.js";
import { playerSkills } from "../../db/schema/index.js";
import type { Database } from "../../db/types.js";

/** Cache ความคืบหน้าทักษะปลูก (0..1) ในหน่วยความจำ เพื่อให้ rollHarvest (sync) อ่านได้ทันที */
const farmingProgressCache = new Map<number, number>();

export function getCachedFarmingProgress(playerId: number): number {
  return farmingProgressCache.get(playerId) ?? 0;
}

export async function getFarmingSkill(db: Database, playerId: number): Promise<FarmingSkillView> {
  const [row] = await db
    .select({ xp: playerSkills.xp })
    .from(playerSkills)
    .where(and(eq(playerSkills.playerId, playerId), eq(playerSkills.skill, "farming")));
  const view = farmingSkillFromXp(row?.xp ?? 0);
  farmingProgressCache.set(playerId, view.skillProgress);
  return view;
}

export async function addFarmingXp(
  db: Database,
  playerId: number,
  action: FarmingActionXpKind,
  now: number,
): Promise<FarmingSkillView> {
  const gain = FARMING_ACTION_XP[action];
  const nowDate = new Date(now);
  const [row] = await db
    .insert(playerSkills)
    .values({ playerId, skill: "farming", xp: gain, updatedAt: nowDate })
    .onConflictDoUpdate({
      target: [playerSkills.playerId, playerSkills.skill],
      set: {
        xp: sql`${playerSkills.xp} + ${gain}`,
        updatedAt: nowDate,
      },
    })
    .returning({ xp: playerSkills.xp });
  const view = farmingSkillFromXp(row?.xp ?? gain);
  farmingProgressCache.set(playerId, view.skillProgress);
  return view;
}
