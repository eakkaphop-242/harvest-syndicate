import { describe, expect, it } from "vitest";
import { buildNpcDialogue, TOWN_NPCS } from "./town-npcs.js";

describe("town-npcs", () => {
  it("defines Mint and Mochi in town-plaza with valid appearances", () => {
    expect(TOWN_NPCS.map((n) => n.id)).toEqual(["mint", "mochi"]);
    expect(TOWN_NPCS[0]!.canOpenShop).toBe(true);
    expect(TOWN_NPCS[1]!.waypoints.length).toBeGreaterThan(1);
  });

  it("builds seasonal & weather-aware Thai dialogue for Mint and Mochi", () => {
    const mint = buildNpcDialogue("mint", { playerName: "อาชง", season: "spring", todayWeather: "sunny" });
    expect(mint.nameTh).toBe("มิ้นท์");
    expect(mint.canOpenShop).toBe(true);
    expect(mint.lines[0]).toContain("อาชง");

    const mochi = buildNpcDialogue("mochi", {
      playerName: "อาชง",
      season: "autumn",
      todayWeather: "sunny",
      tomorrowWeather: "rain",
    });
    expect(mochi.nameTh).toBe("โมจิ");
    expect(mochi.canOpenShop).toBe(false);
    expect(mochi.lines[1]).toContain("ฝนตก");
  });
});
