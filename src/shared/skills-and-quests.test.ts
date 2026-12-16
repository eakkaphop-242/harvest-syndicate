import { describe, expect, it } from "vitest";
import { BALANCE } from "./balance-config.js";
import { FARMING_SKILL_MAX_LEVEL, farmingSkillFromXp } from "./skills.js";
import { affinityTierLabel, pickQuestCard, QUEST_CARDS, resolveQuestCard } from "./quests.js";

describe("E1 farming skill & F10 NPC quest cards", () => {
  it("computes farming skill levels and proportional 2★/5★ star bonuses", () => {
    const lv0 = farmingSkillFromXp(0);
    expect(lv0.level).toBe(0);
    expect(lv0.skillProgress).toBe(0);
    expect(lv0.star2BonusPct).toBe(0);

    const lv1 = farmingSkillFromXp(35);
    expect(lv1.level).toBe(1);
    expect(lv1.nextLevelXp).toBe(80);

    const max = farmingSkillFromXp(99999);
    expect(max.level).toBe(FARMING_SKILL_MAX_LEVEL);
    expect(max.skillProgress).toBe(1);
    expect(max.nextLevelXp).toBeNull();
    expect(max.star2BonusPct).toBe(BALANCE.crops.skillStarBonusAtMax.star2 * 100);
    expect(max.star5BonusPct).toBe(BALANCE.crops.skillStarBonusAtMax.star5 * 100);
  });

  it("picks non-repeating NPC quest cards and resolves seasonal crops & Thai story", () => {
    const picked = pickQuestCard("mint", "M01", () => 0);
    expect(picked).not.toBeNull();
    expect(picked!.id).not.toBe("M01");

    const resolved = resolveQuestCard(QUEST_CARDS[0]!, "autumn", "อาชง");
    expect(resolved.wantItemId).toBe("crop.autumn.fast");
    expect(resolved.wantCropNameTh).toBe("กระเทียม");
    expect(resolved.storyAsk).toContain("อาชง");
    expect(resolved.storyAsk).toContain("กระเทียม");
    expect(resolved.rewardItemId).toBe("seed.autumn.fast");

    expect(affinityTierLabel(0).labelTh).toBe("คนรู้จัก");
    expect(affinityTierLabel(55).labelTh).toBe("เพื่อนสนิท");
  });
});
