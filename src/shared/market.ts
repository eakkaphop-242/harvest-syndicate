import { BALANCE } from "./balance-config.js";

export type MarketCategory = keyof typeof BALANCE.market.priceFloor;

export interface SellQuote {
  /** Integer gold, rounded on the cumulative supply curve to keep split sales additive. */
  total: number;
  newSupplyS: number;
}

const categoryDepth = (category: MarketCategory) => BALANCE.market.depthGold[category];
const categoryFloor = (category: MarketCategory) => BALANCE.market.priceFloor[category];
const normalizeSupply = (supplyS: number) => {
  if (!Number.isFinite(supplyS) || supplyS < 0) throw new RangeError("market supply S must be finite and non-negative");
  return supplyS;
};

/** Market multiplier M(S); S can only lower a price, never raise it above the base price. */
export function marketMultiplier(supplyS: number, category: MarketCategory): number {
  const s = normalizeSupply(supplyS);
  const floor = categoryFloor(category);
  const ratio = floor + (1 - floor) * Math.exp(-BALANCE.market.slippageAlpha * s);
  return Math.min(1, Math.max(floor, ratio));
}

/**
 * Integral sell quote using the item's supply pressure S.
 * K = depthGold / basePrice, so ΔS = qty / K.
 * The cumulative curve is rounded once at each endpoint; sequential split sales therefore
 * telescope to the same integer total as a bulk sale instead of gaining from per-sale rounding.
 */
export function sellQuote(basePrice: number, supplyS: number, qty: number, category: MarketCategory): SellQuote {
  if (!Number.isFinite(basePrice) || basePrice < 0) throw new RangeError("sellQuote: basePrice must be finite and non-negative");
  if (!Number.isSafeInteger(qty) || qty < 0) throw new RangeError("sellQuote: qty must be a non-negative safe integer");

  const startS = normalizeSupply(supplyS);
  if (qty === 0 || basePrice === 0) return { total: 0, newSupplyS: startS };

  const market = BALANCE.market;
  const depthGold = categoryDepth(category);
  const deltaS = qty * basePrice / depthGold;
  const endS = startS + deltaS;
  if (!Number.isFinite(endS)) throw new RangeError("sellQuote: resulting supply S must be finite");
  const alpha = market.slippageAlpha as number;
  const floor = categoryFloor(category);
  const cumulativeGold = (s: number) => {
    const integral = alpha === 0
      ? s
      : floor * s + (1 - floor) * -Math.expm1(-alpha * s) / alpha;
    return depthGold * integral;
  };
  const floorGold = (value: number) => Math.floor(value + Number.EPSILON * Math.max(1, Math.abs(value)) * 4);
  const total = Math.max(0, floorGold(cumulativeGold(endS)) - floorGold(cumulativeGold(startS)));
  return { total, newSupplyS: endS };
}

/** Recover supply pressure in whole game-day steps using the locked real-time λ. */
export function recover(supplyS: number, gameDaysPassed: number): number {
  const s = normalizeSupply(supplyS);
  if (!Number.isFinite(gameDaysPassed)) throw new RangeError("recover: gameDaysPassed must be finite");
  if (gameDaysPassed <= 0 || s === 0) return s;

  const stepDays = BALANCE.market.recoveryStepGameDays;
  const steps = Math.floor(gameDaysPassed / stepDays);
  if (steps === 0) return s;

  const elapsedRealHours = steps * stepDays * BALANCE.gameDayRealMinutes / 60;
  return s * Math.exp(-BALANCE.market.recoveryLambdaPerRealHour * elapsedRealHours);
}
