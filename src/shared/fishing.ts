export type Season = "spring" | "summer" | "autumn" | "winter";
export type WeatherKind = "sunny" | "rain" | "storm" | "snow";

export type FishingZoneKind = "nearshore" | "offshore" | "reef";
export type FishRarity = "common" | "uncommon" | "rare";

/** Tunable I1 minigame defaults for playtesting; these are not locked economy values. */
export const FISHING_PLAYTEST = {
  cooldownMs: 5_000,
  biteDelayMinMs: 2_000,
  biteDelayMaxMs: 4_000,
  cueIntervalMs: 450,
  hookWindowMs: 1_200,
  updateIntervalMs: 100,
  playerSpeed: 42,
  fishSpeed: { common: 20, uncommon: 27, rare: 34 } satisfies Record<FishRarity, number>,
  fishMoveMinMs: 650,
  fishMoveMaxMs: 1_450,
  startingTension: 42,
  startingLineStrength: 100,
  safeTensionMin: 25,
  safeTensionMax: 70,
  reelTensionPerSecond: 20,
  relaxTensionPerSecond: 24,
  distantFishTensionPerSecond: 7,
  lineDamagePerSecondAtMaxTension: 3,
  slackThreshold: 10,
  slackEscapeMs: 2_500,
  trackingDistance: 18,
  catchProgressPerSecond: 9,
} as const;

export interface FishSpecies {
  itemId: string;
  name: string;
  rarity: FishRarity;
  seasons: readonly Season[];
  zones: readonly FishingZoneKind[];
  preferredTime: "day" | "night";
  preferredWeather: readonly WeatherKind[];
}

export const FISH_ROSTER: readonly FishSpecies[] = [
  { itemId: "fish.silver-barb", name: "ปลาตะเพียนขาว", rarity: "common", seasons: ["spring", "summer", "autumn", "winter"], zones: ["nearshore"], preferredTime: "day", preferredWeather: ["sunny", "rain", "storm", "snow"] },
  { itemId: "fish.nile-tilapia", name: "ปลานิล", rarity: "uncommon", seasons: ["spring", "summer", "autumn", "winter"], zones: ["nearshore"], preferredTime: "day", preferredWeather: ["sunny"] },
  { itemId: "fish.mullet", name: "ปลากระบอก", rarity: "common", seasons: ["spring", "summer", "autumn", "winter"], zones: ["nearshore"], preferredTime: "day", preferredWeather: ["sunny", "rain", "storm", "snow"] },
  { itemId: "fish.sailfish", name: "ปลาอินทรี", rarity: "uncommon", seasons: ["spring", "summer", "autumn", "winter"], zones: ["offshore"], preferredTime: "night", preferredWeather: ["rain", "storm"] },
  { itemId: "fish.climbing-perch", name: "ปลากระดี่", rarity: "common", seasons: ["spring"], zones: ["nearshore"], preferredTime: "day", preferredWeather: ["sunny", "rain", "storm", "snow"] },
  { itemId: "fish.fourfinger-threadfin", name: "ปลาจาระเม็ด", rarity: "uncommon", seasons: ["spring"], zones: ["offshore"], preferredTime: "night", preferredWeather: ["rain", "storm"] },
  { itemId: "fish.hampala-barb", name: "ปลากราย", rarity: "rare", seasons: ["spring"], zones: ["offshore", "reef"], preferredTime: "day", preferredWeather: ["rain", "storm"] },
  { itemId: "fish.pomfret", name: "ปลากะพงขาว", rarity: "common", seasons: ["summer"], zones: ["nearshore"], preferredTime: "day", preferredWeather: ["sunny", "rain", "storm", "snow"] },
  { itemId: "fish.yellow-catfish", name: "ปลากดเหลือง", rarity: "uncommon", seasons: ["summer"], zones: ["nearshore", "reef"], preferredTime: "night", preferredWeather: ["rain"] },
  { itemId: "fish.king-mackerel", name: "ปลากระโทงร่ม", rarity: "rare", seasons: ["summer"], zones: ["offshore"], preferredTime: "day", preferredWeather: ["storm"] },
  { itemId: "fish.snakeskin-gourami", name: "ปลาสลิด", rarity: "common", seasons: ["autumn"], zones: ["nearshore"], preferredTime: "day", preferredWeather: ["sunny", "rain", "storm", "snow"] },
  { itemId: "fish.barramundi", name: "ปลากุเลา", rarity: "uncommon", seasons: ["autumn"], zones: ["offshore", "reef"], preferredTime: "night", preferredWeather: ["rain", "storm"] },
  { itemId: "fish.three-spot-gourami", name: "ปลากระสูบขีด", rarity: "rare", seasons: ["autumn"], zones: ["reef", "offshore"], preferredTime: "day", preferredWeather: ["sunny", "rain", "storm", "snow"] },
  { itemId: "fish.clown-knifefish", name: "ปลาหมอ", rarity: "common", seasons: ["winter"], zones: ["nearshore"], preferredTime: "day", preferredWeather: ["sunny", "rain", "storm", "snow"] },
  { itemId: "fish.striped-pangasius", name: "ปลาสวาย", rarity: "uncommon", seasons: ["winter"], zones: ["nearshore", "offshore"], preferredTime: "night", preferredWeather: ["rain", "storm"] },
  { itemId: "fish.grouper", name: "ปลากะรัง", rarity: "rare", seasons: ["winter"], zones: ["reef"], preferredTime: "night", preferredWeather: ["rain"] },
];

export interface FishingContext {
  season: Season;
  isNight: boolean;
  weather: WeatherKind;
  zone: FishingZoneKind;
}

const rarityRate = (available: readonly FishRarity[]) => {
  const hasCommon = available.includes("common");
  const hasUncommon = available.includes("uncommon");
  const hasRare = available.includes("rare");
  if (!hasCommon && !hasUncommon && hasRare) return { common: 0, uncommon: 0, rare: 1 };
  if (hasCommon && hasUncommon && hasRare) return { common: 0.65, uncommon: 0.27, rare: 0.08 };
  if (!hasCommon && hasUncommon && hasRare) return { common: 0, uncommon: 0.92, rare: 0.08 };
  if (hasCommon && !hasUncommon && hasRare) return { common: 0.92, uncommon: 0, rare: 0.08 };
  if (hasCommon && hasUncommon) return { common: 65 / 92, uncommon: 27 / 92, rare: 0 };
  if (hasRare) return { common: 0, uncommon: 0, rare: 1 };
  if (hasCommon) return { common: 1, uncommon: 0, rare: 0 };
  if (hasUncommon) return { common: 0, uncommon: 1, rare: 0 };
  return { common: 0, uncommon: 0, rare: 0 };
};

export function fishPool(ctx: FishingContext): readonly FishSpecies[] {
  return FISH_ROSTER.filter((f) =>
    f.seasons.includes(ctx.season) &&
    f.zones.includes(ctx.zone),
  );
}

export function rollFishingCatch(ctx: FishingContext, rng: () => number = Math.random): FishSpecies | null {
  const pool = fishPool(ctx);
  if (!pool.length) return null;
  const rarities = [...new Set(pool.map((f) => f.rarity))];
  const rates = rarityRate(rarities);
  const r = rng();
  const rarity: FishRarity = r < rates.common ? "common" : r < rates.common + rates.uncommon ? "uncommon" : "rare";
  let tier: FishSpecies[] = [...pool.filter((f) => f.rarity === rarity)];
  if (!tier.length) tier = [...pool];

  const weights = tier.map((f) => {
    let weight = 1;
    if ((ctx.isNight ? "night" : "day") === f.preferredTime) weight *= 1.20;
    if (f.preferredWeather.includes(ctx.weather)) weight *= 1.20;
    return Math.min(weight, 1.75);
  });
  const total = weights.reduce((n, w) => n + w, 0);
  let pick = rng() * total;
  for (let i = 0; i < tier.length; i++) {
    pick -= weights[i]!;
    if (pick <= 0) return tier[i]!;
  }
  return tier.at(-1) ?? null;
}
