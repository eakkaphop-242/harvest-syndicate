import { parseFishItem } from "../../../shared/items.js";
import {
  FISHING_PLAYTEST,
  rollFishingCatch,
  type FishingContext,
  type FishingZoneKind,
  type FishRarity,
  type FishSpecies,
  type WeatherKind,
} from "../../../shared/fishing.js";
import type { FishingCatch, FishingEscaped, FishingProgress } from "../../../shared/protocol.js";
import { GameError } from "../../core/errors.js";
import type { Database, Tx } from "../../db/types.js";
import { withTx } from "../../db/tx.js";
import type { Farm } from "../farm/service.js";
import type { Movement } from "../movement/service.js";
import { telemetryEvents } from "../../db/schema/index.js";
import { calendar, realDayIndex } from "../world/clock.js";
import { ensureWeather } from "../world/service.js";

const fail = (code: ConstructorParameters<typeof GameError>[0]): never => { throw new GameError(code); };
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const randomBetween = (rng: () => number, min: number, max: number) =>
  min + clamp(rng(), 0, 0.999_999) * (max - min);
const moveTowards = (current: number, target: number, maxDelta: number) =>
  current < target ? Math.min(current + maxDelta, target) : Math.max(current - maxDelta, target);

export interface FishingWorld {
  epoch: number;
  worldSeed: number;
}

export interface FishingNotifier {
  progress(playerId: number, progress: FishingProgress): void;
  catch(playerId: number, result: FishingCatch): void;
  escaped(playerId: number, result: FishingEscaped): void;
}

interface FishingRound {
  sessionId: string;
  playerId: number;
  fish: FishSpecies;
  zone: FishingZoneKind;
  phase: "waiting" | "hook" | "fight";
  cues: number;
  cue: number;
  nextCueAt: number;
  deadlineAt: number | null;
  fishPosition: number;
  fishTarget: number;
  playerPosition: number;
  tension: number;
  lineStrength: number;
  progress: number;
  reeling: boolean;
  steering: -1 | 0 | 1;
  slackMs: number;
  fightMs: number;
  safeFightMs: number;
  quickHook: boolean;
  settling: boolean;
  lastTickAt: number;
  nextFishMoveAt: number;
}

export function createFishing(deps: {
  movement: Movement;
  farm: Pick<Farm, "putInBackpack" | "markAction">;
  world: FishingWorld;
  notifier: FishingNotifier;
  onCatch?: (tx: Tx, playerId: number, result: FishingCatch, now: number) => Promise<void> | void;
  cooldownMs?: number;
  rng?: () => number;
}) {
  const cooldownMs = deps.cooldownMs ?? FISHING_PLAYTEST.cooldownMs;
  const cooldowns = new Map<number, number>();
  const rounds = new Map<string, FishingRound>();
  const rng = deps.rng ?? Math.random;
  let ticking = false;

  function sendProgress(round: FishingRound) {
    deps.notifier.progress(round.playerId, {
      phase: round.phase,
      cue: round.cue,
      cues: round.cues,
      deadlineAt: round.deadlineAt,
      fishPosition: round.fishPosition,
      playerPosition: round.playerPosition,
      tension: round.tension,
      lineStrength: round.lineStrength,
      progress: round.progress,
    });
  }

  function escape(round: FishingRound, reason: FishingEscaped["reason"], now: number) {
    if (round.settling || rounds.get(round.sessionId) !== round) return;
    rounds.delete(round.sessionId);
    cooldowns.set(round.playerId, now + cooldownMs);
    deps.notifier.escaped(round.playerId, { reason });
  }

  async function cast(db: Database, input: { sessionId: string; playerId: number; now?: number }) {
    const now = input.now ?? Date.now();
    if (rounds.has(input.sessionId)) fail("fishing.active");
    const left = cooldowns.get(input.playerId);
    if (left != null && now < left) fail("fishing.cooldown");

    const body = deps.movement.locate(input.sessionId);
    if (!body) throw new GameError("not_allowed");
    const zone = deps.movement.fishingZone(input.sessionId);
    if (!zone) fail("fishing.not_in_zone");
    if (zone !== "nearshore" && body.boating !== true) fail("fishing.boat_required");

    const realDay = realDayIndex(now, deps.world.epoch);
    const rows = await ensureWeather(db, deps.world.worldSeed, realDay, realDay);
    const weather = rows.find((r) => r.day === realDay)?.kind;
    if (!weather) fail("internal_error");

    const cal = calendar(now, deps.world.epoch);
    const ctx: FishingContext = {
      season: cal.season,
      isNight: cal.isNight,
      weather: weather as WeatherKind,
      zone: zone as FishingZoneKind,
    };
    const fish = rollFishingCatch(ctx, rng);
    if (fish == null) throw new GameError("fishing.no_pool");
    if (!parseFishItem(fish.itemId)) fail("internal_error");

    const cues = 1 + Math.floor(clamp(rng(), 0, 0.999_999) * 3);
    const round: FishingRound = {
      sessionId: input.sessionId,
      playerId: input.playerId,
      fish,
      zone: zone as FishingZoneKind,
      phase: "waiting",
      cues,
      cue: 0,
      nextCueAt: now + randomBetween(rng, FISHING_PLAYTEST.biteDelayMinMs, FISHING_PLAYTEST.biteDelayMaxMs),
      deadlineAt: null,
      fishPosition: 50,
      fishTarget: 50,
      playerPosition: 50,
      tension: FISHING_PLAYTEST.startingTension,
      lineStrength: FISHING_PLAYTEST.startingLineStrength,
      progress: 0,
      reeling: false,
      steering: 0,
      slackMs: 0,
      fightMs: 0,
      safeFightMs: 0,
      quickHook: false,
      settling: false,
      lastTickAt: now,
      nextFishMoveAt: now + randomBetween(rng, FISHING_PLAYTEST.fishMoveMinMs, FISHING_PLAYTEST.fishMoveMaxMs),
    };
    rounds.set(input.sessionId, round);
    sendProgress(round);
  }

  function hook(input: { sessionId: string; now?: number }) {
    const now = input.now ?? Date.now();
    const round = rounds.get(input.sessionId);
    if (!round || round.settling) throw new GameError("fishing.not_active");
    const deadlineAt = round.deadlineAt;
    if (round.phase !== "hook" || deadlineAt == null) throw new GameError("fishing.not_biting");
    if (now > deadlineAt) {
      escape(round, "missed_hook", now);
      return;
    }
    round.phase = "fight";
    round.deadlineAt = null;
    round.quickHook = deadlineAt - now >= FISHING_PLAYTEST.hookWindowMs / 2;
    round.lastTickAt = now;
    sendProgress(round);
  }

  function control(input: { sessionId: string; reeling: boolean; steering: -1 | 0 | 1 }) {
    const round = rounds.get(input.sessionId);
    if (!round || round.settling) throw new GameError("fishing.not_active");
    if (round.phase !== "fight") throw new GameError("fishing.not_fighting");
    round.reeling = input.reeling;
    round.steering = input.steering;
  }

  function cancel(input: { sessionId: string; now?: number }) {
    const round = rounds.get(input.sessionId);
    if (round) escape(round, "cancelled", input.now ?? Date.now());
  }

  async function finishCatch(db: Database, round: FishingRound, now: number) {
    const safeRatio = round.fightMs === 0 ? 0 : round.safeFightMs / round.fightMs;
    const star = round.quickHook && safeRatio >= 0.9 ? 3 : safeRatio >= 0.7 ? 2 : 1;
    const result: FishingCatch = {
      itemId: round.fish.itemId,
      name: round.fish.name,
      rarity: round.fish.rarity,
      zone: round.zone,
      star,
    };
    round.settling = true;
    try {
      await withTx(db, async (tx) => {
        await deps.farm.putInBackpack(tx, round.playerId, {
          itemId: result.itemId,
          star,
          rotten: false,
          count: 1,
          agedHours: 0,
        }, now);
        await tx.insert(telemetryEvents).values({
          type: "fishing.catch",
          playerId: round.playerId,
          payload: { itemId: result.itemId, rarity: result.rarity, zone: round.zone, star: result.star },
          createdAt: new Date(now),
        });
        await deps.onCatch?.(tx, round.playerId, result, now);
      });
    } catch (error) {
      round.settling = false;
      if (error instanceof GameError && error.code === "farm.backpack_full") {
        escape(round, "backpack_full", now);
        return;
      }
      escape(round, "server_error", now);
      throw error;
    }
    rounds.delete(round.sessionId);
    cooldowns.set(round.playerId, now + cooldownMs);
    deps.farm.markAction(round.playerId, now);
    deps.notifier.catch(round.playerId, result);
  }

  async function tick(db: Database, now = Date.now()) {
    if (ticking) return;
    ticking = true;
    let firstError: unknown;
    let hasError = false;
    try {
      for (const round of rounds.values()) {
        if (round.settling) continue;
        const body = deps.movement.locate(round.sessionId);
        if (!body || deps.movement.fishingZone(round.sessionId) !== round.zone ||
          (round.zone !== "nearshore" && body.boating !== true)) {
          escape(round, "left_zone", now);
          continue;
        }

        if (round.phase === "waiting" && now >= round.nextCueAt) {
          round.cue++;
          if (round.cue >= round.cues) {
            round.phase = "hook";
            round.deadlineAt = now + FISHING_PLAYTEST.hookWindowMs;
          } else {
            round.nextCueAt = now + FISHING_PLAYTEST.cueIntervalMs;
          }
          sendProgress(round);
          continue;
        }
        if (round.phase === "hook") {
          if (round.deadlineAt != null && now > round.deadlineAt) escape(round, "missed_hook", now);
          continue;
        }
        if (round.phase !== "fight" || now - round.lastTickAt < FISHING_PLAYTEST.updateIntervalMs) continue;

        const dtMs = Math.min(now - round.lastTickAt, 250);
        const dt = dtMs / 1000;
        round.lastTickAt = now;
        if (now >= round.nextFishMoveAt) {
          round.fishTarget = clamp(rng(), 0, 1) * 100;
          round.nextFishMoveAt = now + randomBetween(rng, FISHING_PLAYTEST.fishMoveMinMs, FISHING_PLAYTEST.fishMoveMaxMs);
        }
        round.fishPosition = moveTowards(round.fishPosition, round.fishTarget, FISHING_PLAYTEST.fishSpeed[round.fish.rarity] * dt);
        round.playerPosition = clamp(
          round.playerPosition + round.steering * FISHING_PLAYTEST.playerSpeed * dt,
          0,
          100,
        );
        const distance = Math.abs(round.fishPosition - round.playerPosition);
        const tensionRate = (round.reeling ? FISHING_PLAYTEST.reelTensionPerSecond : -FISHING_PLAYTEST.relaxTensionPerSecond) +
          (distance > FISHING_PLAYTEST.trackingDistance ? FISHING_PLAYTEST.distantFishTensionPerSecond : 0);
        round.tension = clamp(round.tension + tensionRate * dt, 0, 100);
        round.fightMs += dtMs;
        if (round.tension >= FISHING_PLAYTEST.safeTensionMin && round.tension <= FISHING_PLAYTEST.safeTensionMax) {
          round.safeFightMs += dtMs;
        } else if (round.tension > FISHING_PLAYTEST.safeTensionMax) {
          round.quickHook = false;
        }
        if (round.tension < FISHING_PLAYTEST.slackThreshold) round.slackMs += dtMs;
        else round.slackMs = 0;
        if (round.tension > FISHING_PLAYTEST.safeTensionMax) {
          const ratio = (round.tension - FISHING_PLAYTEST.safeTensionMax) / (100 - FISHING_PLAYTEST.safeTensionMax);
          round.lineStrength = Math.max(0, round.lineStrength - FISHING_PLAYTEST.lineDamagePerSecondAtMaxTension * ratio * dt);
        }
        if (round.reeling && distance <= FISHING_PLAYTEST.trackingDistance &&
          round.tension >= FISHING_PLAYTEST.safeTensionMin && round.tension <= FISHING_PLAYTEST.safeTensionMax) {
          round.progress = Math.min(100, round.progress + FISHING_PLAYTEST.catchProgressPerSecond * dt);
        }
        if (round.slackMs >= FISHING_PLAYTEST.slackEscapeMs) {
          escape(round, "too_slack", now);
          continue;
        }
        if (round.lineStrength <= 0) {
          escape(round, "line_broke", now);
          continue;
        }
        if (round.progress >= 100) {
          try {
            await finishCatch(db, round, now);
          } catch (error) {
            if (!hasError) {
              hasError = true;
              firstError = error;
            }
          }
          continue;
        }
        sendProgress(round);
      }
      if (hasError) throw firstError;
    } finally {
      ticking = false;
    }
  }

  return { cast, hook, control, cancel, tick };
}
