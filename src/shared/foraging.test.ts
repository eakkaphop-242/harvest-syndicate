import { describe, expect, it } from "vitest";
import { parseResourceItem, resourceItemId } from "./items.js";
import { resourceYieldForTier, WILD_NODE_META, WILD_NODES, wildNodeAt } from "./foraging.js";
import { SKILL_IDS, skillSummaryFromXp } from "./skills.js";

describe("shared foraging, resources & expanded skills", () => {
  it("parses wood, stone, and fiber resource items", () => {
    expect(resourceItemId("wood")).toBe("res.wood");
    expect(parseResourceItem("res.wood")).toBe("wood");
    expect(parseResourceItem("res.stone")).toBe("stone");
    expect(parseResourceItem("res.fiber")).toBe("fiber");
    expect(parseResourceItem("res.gold")).toBeNull();
  });

  it("locates wild resource nodes and scales yield by tool tier", () => {
    const first = WILD_NODES[0]!;
    expect(wildNodeAt(first.zone, first.tx, first.ty)?.id).toBe(first.id);
    expect(wildNodeAt("nonexistent", 0, 0)).toBeNull();
    expect(WILD_NODE_META.stump.tool).toBe("axe");
    expect(WILD_NODE_META.rock.tool).toBe("pickaxe");
    expect(WILD_NODE_META.weeds.tool).toBe("scythe");
    expect(resourceYieldForTier("wood")).toBe(1);
    expect(resourceYieldForTier("copper")).toBe(2);
    expect(resourceYieldForTier("iridium")).toBe(4);
  });

  it("includes foraging and mining in E1 skills", () => {
    expect(SKILL_IDS).toContain("foraging");
    expect(SKILL_IDS).toContain("mining");
    expect(skillSummaryFromXp("foraging", 35).level).toBe(1);
    expect(skillSummaryFromXp("mining", 90).level).toBe(2);
  });
});
