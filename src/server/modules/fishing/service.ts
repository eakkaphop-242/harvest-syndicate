import { parseFishItem } from "../../../shared/items.js";
import { rollFishingCatch, type FishingContext, type FishingZoneKind, type WeatherKind } from "../../../shared/fishing.js";
import { GameError } from "../../core/errors.js";
import type { Database } from "../../db/types.js";
import { withTx } from "../../db/tx.js";
import type { Farm } from "../farm/service.js";
import type { Movement } from "../movement/service.js";
import { telemetryEvents } from "../../db/schema/index.js";
import { calendar, realDayIndex } from "../world/clock.js";
import { ensureWeather } from "../world/service.js";

const fail = (code: ConstructorParameters<typeof GameError>[0]): never => { throw new GameError(code); };

export interface FishingWorld {
  epoch: number;
  worldSeed: number;
}

export function createFishing(deps: {
  movement: Movement;
  farm: Pick<Farm, "putInBackpack" | "markAction">;
  world: FishingWorld;
  cooldownMs?: number;
  rng?: () => number;
}) {
  const cooldownMs = deps.cooldownMs ?? 5_000;
  const cooldowns = new Map<number, number>();
  const rng = deps.rng ?? Math.random;

  async function cast(db: Database, input: { sessionId: string; playerId: number; now?: number }) {
    const now = input.now ?? Date.now();
    const body = deps.movement.locate(input.sessionId);
    if (!body) throw new GameError("not_allowed");
    const zone = deps.movement.fishingZone(input.sessionId);
    if (!zone) fail("fishing.not_in_zone");
    if (zone !== "nearshore" && body.boating !== true) fail("fishing.boat_required");
    const left = cooldowns.get(input.playerId);
    if (left != null && now < left) fail("fishing.cooldown");

    const cal = calendar(now, deps.world.epoch);
    const realDay = realDayIndex(now, deps.world.epoch);
    const rows = await ensureWeather(db, deps.world.worldSeed, realDay, realDay);
    const weather = rows.find((r) => r.day === realDay)?.kind;
    if (!weather) fail("internal_error");

    const ctx: FishingContext = {
      season: cal.season,
      isNight: cal.isNight,
      weather: weather as WeatherKind,
      zone: zone as FishingZoneKind,
    };
    const fish = rollFishingCatch(ctx, rng);
    if (fish == null) throw new GameError("fishing.no_pool");
    if (!parseFishItem(fish.itemId)) fail("internal_error");

    await withTx(db, async (tx) => {
      await deps.farm.putInBackpack(tx, input.playerId, {
        itemId: fish.itemId,
        star: 1,
        rotten: false,
        count: 1,
        agedHours: 0,
      }, now);
      await tx.insert(telemetryEvents).values({
        type: "fishing.catch",
        playerId: input.playerId,
        payload: { itemId: fish.itemId, rarity: fish.rarity, zone },
        createdAt: new Date(now),
      });
    });
    cooldowns.set(input.playerId, now + cooldownMs);
    deps.farm.markAction(input.playerId, now);
    return fish;
  }

  return { cast };
}
