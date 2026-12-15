import { describe, expect, it } from "vitest";
import { BALANCE } from "./balance-config.js";
import { marketMultiplier, recover, sellQuote, type MarketCategory } from "./market.js";

describe("NPC market supply curve (#82)", () => {
  it("gives the same integer total for ten one-item sales and one ten-item sale", () => {
    const bulk = sellQuote(30, 0, 10, "cropAndLivestock");
    let supplyS = 0;
    let total = 0;
    for (let i = 0; i < 10; i++) {
      const quote = sellQuote(30, supplyS, 1, "cropAndLivestock");
      total += quote.total;
      supplyS = quote.newSupplyS;
    }
    expect(total).toBe(bulk.total);
    expect(supplyS).toBeCloseTo(bulk.newSupplyS, 12);
  });

  it("uses the locked monetary depth for each market category", () => {
    const cases: [MarketCategory, number][] = [
      ["cropAndLivestock", BALANCE.market.depthGold.cropAndLivestock],
      ["wildAndFish", BALANCE.market.depthGold.wildAndFish],
      ["processed", BALANCE.market.depthGold.processed],
    ];
    for (const [category, depthGold] of cases) {
      expect(sellQuote(25, 0.4, 8, category).newSupplyS).toBeCloseTo(0.4 + 8 * 25 / depthGold, 12);
    }
  });

  it("keeps quotes between the category floor and base price", () => {
    for (const category of ["cropAndLivestock", "wildAndFish", "processed"] as const) {
      const floor = BALANCE.market.priceFloor[category];
      const quote = sellQuote(100, 100, 5, category);
      expect(marketMultiplier(100, category)).toBeGreaterThanOrEqual(floor);
      expect(marketMultiplier(100, category)).toBeLessThanOrEqual(1);
      expect(quote.total).toBeGreaterThanOrEqual(Math.floor(100 * 5 * floor));
      expect(quote.total).toBeLessThanOrEqual(100 * 5);
    }
  });

  it("recovers only in complete game-day steps and never raises S", () => {
    const startingS = 2;
    const halfStep = recover(startingS, BALANCE.market.recoveryStepGameDays / 2);
    const oneStep = recover(startingS, BALANCE.market.recoveryStepGameDays);
    expect(halfStep).toBe(startingS);
    expect(oneStep).toBeLessThan(startingS);
    expect(recover(startingS, 48)).toBeLessThan(oneStep);
    expect(recover(startingS, 48)).toBeGreaterThanOrEqual(0);
  });

  it("moves a 0.40 market back above 0.95 after 36 real hours without exceeding 1.00", () => {
    const floor = BALANCE.market.priceFloor.cropAndLivestock;
    const alpha = BALANCE.market.slippageAlpha;
    const startingS = -Math.log((0.4 - floor) / (1 - floor)) / alpha;
    const recoveredS = recover(startingS, 72); // 36 real hours at 30 real minutes per game day
    const recoveredRatio = marketMultiplier(recoveredS, "cropAndLivestock");
    expect(recoveredRatio).toBeGreaterThanOrEqual(0.95);
    expect(recoveredRatio).toBeLessThanOrEqual(1);
  });
});
