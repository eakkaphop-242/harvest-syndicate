import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { parseTiledMap } from "../../../shared/tilemap.js";
import type { FishingCatch, FishingProgress } from "../../../shared/protocol.js";
import { createMemoryDb } from "../../db/memory-db.js";
import type { Database, Tx } from "../../db/types.js";
import type { Stack } from "../../../shared/inventory.js";
import type { Farm } from "../farm/service.js";
import { telemetryEvents } from "../../db/schema/index.js";
import { eq } from "drizzle-orm";
import { GameError } from "../../core/errors.js";
import { createMovement } from "../movement/service.js";
import { createFishing } from "./service.js";

const P = { speedTilesPerSec: 4, hitbox: { w: 20, h: 12 } };
const map = parseTiledMap("fish-test", {
  width: 8,
  height: 8,
  tilewidth: 32,
  tileheight: 32,
  infinite: false,
  layers: [
    { name: "Ground", type: "tilelayer", width: 8, height: 8, data: Array(64).fill(1) },
    { name: "Water", type: "tilelayer", width: 8, height: 8, data: (() => {
      const d = Array(64).fill(0);
      for (let y = 3; y < 7; y++) for (let x = 3; x < 7; x++) d[y * 8 + x] = 1;
      return d;
    })() },
    { name: "Collision", type: "tilelayer", width: 8, height: 8, data: Array(64).fill(0) },
    { name: "Zones", type: "objectgroup", objects: [
      { id: 1, name: "start", type: "spawn", x: 64, y: 96 },
      { id: 2, name: "shore", type: "fishingZone", x: 64, y: 64, width: 64, height: 64, properties: [{ name: "kind", type: "string", value: "nearshore" }] },
      { id: 3, name: "offshore", type: "fishingZone", x: 96, y: 96, width: 128, height: 128, properties: [{ name: "kind", type: "string", value: "offshore" }] },
      { id: 4, name: "dock", type: "boatDock", x: 64, y: 64, width: 64, height: 64 },
    ] },
  ],
});

let db: Database, close: () => Promise<void>;
beforeAll(async () => ({ db, close } = await createMemoryDb()));
afterAll(() => close());

function createFishingFixture(
  rng: () => number = () => 0,
  putInBackpack?: Pick<Farm, "putInBackpack">["putInBackpack"],
  onCatch?: (tx: Tx, playerId: number, result: FishingCatch, now: number) => Promise<void> | void,
) {
  const movement = createMovement(new Map([[map.id, map]]), P, { zone: map.id, spawn: "start" });
  const player = { zone: "", x: 0, y: 0, facing: "down" as const, moving: false, away: false, boating: false };
  movement.spawn(player, "a");
  Object.assign(player, { x: 80, y: 80 });

  const caught: Stack[] = [];
  const results: FishingCatch[] = [];
  const progress: FishingProgress[] = [];
  const escaped: string[] = [];
  const markAction = vi.fn();
  const fishing = createFishing({
    movement,
    farm: {
      putInBackpack: putInBackpack ?? (async (_tx: Tx, _playerId: number, stack: Stack) => { caught.push(stack); }),
      markAction,
    } satisfies Pick<Farm, "putInBackpack" | "markAction">,
    world: { epoch: 0, worldSeed: 1 },
    notifier: {
      progress: (_playerId, state) => progress.push(state),
      catch: (_playerId, result) => results.push(result),
      escaped: (_playerId, result) => escaped.push(result.reason),
    },
    onCatch,
    rng,
  });
  return { fishing, movement, player, caught, results, progress, escaped, markAction };
}

async function playFightUntil(fishing: ReturnType<typeof createFishing>, isDone: () => boolean) {
  for (let now = 3_101; now <= 4_101 && !isDone(); now += 100) {
    fishing.control({ sessionId: "a", reeling: false, steering: -1 });
    await fishing.tick(db, now);
  }
  for (let now = 4_201; now <= 60_000 && !isDone(); now += 100) {
    const cyclePosition = (now - 4_201) % 1_800;
    fishing.control({ sessionId: "a", reeling: cyclePosition < 1_000, steering: 0 });
    await fishing.tick(db, now);
  }
}

describe("I1 fishing minigame (#212)", () => {
  it("awards only after server-side hook and line-control phases, once", async () => {
    const { fishing, player, caught, results, progress, markAction } = createFishingFixture();
    await fishing.cast(db, { sessionId: "a", playerId: 1, now: 1_000 });
    expect(progress.at(-1)?.phase).toBe("waiting");
    expect(caught).toHaveLength(0);

    await fishing.tick(db, 3_000);
    expect(progress.at(-1)?.phase).toBe("hook");
    fishing.hook({ sessionId: "a", now: 3_001 });
    expect(progress.at(-1)?.phase).toBe("fight");
    await playFightUntil(fishing, () => caught.length > 0);

    expect(caught).toHaveLength(1);
    expect(caught[0]).toMatchObject({ itemId: expect.stringMatching(/^fish\./), star: 3, count: 1 });
    expect(results[0]).toMatchObject({ itemId: caught[0]?.itemId, star: 3, zone: "nearshore" });
    expect(markAction).toHaveBeenCalledOnce();
    const rows = await db.select().from(telemetryEvents).where(eq(telemetryEvents.type, "fishing.catch"));
    expect(rows.filter((row) => row.playerId === 1)).toHaveLength(1);
    await fishing.tick(db, 61_000);
    expect(caught).toHaveLength(1);
    expect(results).toHaveLength(1);

    Object.assign(player, { x: 160, y: 160, boating: false });
    await expect(fishing.cast(db, { sessionId: "a", playerId: 1, now: 70_000 }))
      .rejects.toMatchObject({ code: "fishing.boat_required" });
    player.boating = true;
    await fishing.cast(db, { sessionId: "a", playerId: 1, now: 70_001 });
    expect(progress.at(-1)?.phase).toBe("waiting");
  });

  it("misses an unhooked bite on the server and gives no fish", async () => {
    const { fishing, caught, progress, escaped } = createFishingFixture();
    await fishing.cast(db, { sessionId: "a", playerId: 2, now: 1_000 });
    await fishing.tick(db, 3_000);
    expect(progress.at(-1)?.phase).toBe("hook");

    await fishing.tick(db, 4_201);

    expect(escaped).toEqual(["missed_hook"]);
    expect(caught).toHaveLength(0);
  });

  it("cancels a round when the player leaves its fishing zone", async () => {
    const { fishing, player, escaped } = createFishingFixture();
    await fishing.cast(db, { sessionId: "a", playerId: 3, now: 1_000 });
    Object.assign(player, { x: 160, y: 160, boating: false });

    await fishing.tick(db, 1_100);

    expect(escaped).toEqual(["left_zone"]);
  });

  it("cancels explicitly and applies the round cooldown", async () => {
    const { fishing, caught, escaped } = createFishingFixture();
    await fishing.cast(db, { sessionId: "a", playerId: 6, now: 1_000 });
    fishing.cancel({ sessionId: "a", now: 1_100 });
    fishing.cancel({ sessionId: "a", now: 1_200 });

    expect(escaped).toEqual(["cancelled"]);
    expect(caught).toHaveLength(0);
    await expect(fishing.cast(db, { sessionId: "a", playerId: 6, now: 2_000 }))
      .rejects.toMatchObject({ code: "fishing.cooldown" });
  });

  it("does not award or persist a catch when the backpack is full", async () => {
    const { fishing, caught, results, escaped } = createFishingFixture(
      () => 0,
      async () => { throw new GameError("farm.backpack_full"); },
    );
    await fishing.cast(db, { sessionId: "a", playerId: 4, now: 1_000 });
    await fishing.tick(db, 3_000);
    fishing.hook({ sessionId: "a", now: 3_001 });

    await playFightUntil(fishing, () => escaped.length > 0);

    expect(escaped).toEqual(["backpack_full"]);
    expect(caught).toHaveLength(0);
    expect(results).toHaveLength(0);
  });

  it("reports unexpected persistence failures and clears the active round", async () => {
    const failure = new Error("storage unavailable");
    const { fishing, escaped } = createFishingFixture(
      () => 0,
      async () => { throw failure; },
    );
    await fishing.cast(db, { sessionId: "a", playerId: 7, now: 1_000 });
    await fishing.tick(db, 3_000);
    fishing.hook({ sessionId: "a", now: 3_001 });

    await expect(playFightUntil(fishing, () => escaped.length > 0)).rejects.toBe(failure);
    expect(escaped).toEqual(["server_error"]);
    await expect(fishing.cast(db, { sessionId: "a", playerId: 7, now: 2_000 }))
      .rejects.toMatchObject({ code: "fishing.cooldown" });
  });

  it("escapes when line tension stays slack", async () => {
    const { fishing, caught, escaped } = createFishingFixture();
    await fishing.cast(db, { sessionId: "a", playerId: 5, now: 1_000 });
    await fishing.tick(db, 3_000);
    fishing.hook({ sessionId: "a", now: 3_001 });

    for (let now = 3_101; now <= 8_001 && escaped.length === 0; now += 100) {
      fishing.control({ sessionId: "a", reeling: false, steering: 0 });
      await fishing.tick(db, now);
    }

    expect(escaped).toEqual(["too_slack"]);
    expect(caught).toHaveLength(0);
  });

  it("ignores cancel while catch persistence is settling and invokes onCatch inside Tx", async () => {
    const caught: Stack[] = [];
    const onCatch = vi.fn();
    let cancelDuringTx: (() => void) | undefined;
    const { fishing, results, escaped } = createFishingFixture(
      () => 0,
      async (_tx, _playerId, stack) => {
        cancelDuringTx?.();
        await Promise.resolve();
        caught.push(stack);
      },
      onCatch,
    );
    cancelDuringTx = () => fishing.cancel({ sessionId: "a", now: 50_000 });
    await fishing.cast(db, { sessionId: "a", playerId: 8, now: 1_000 });
    await fishing.tick(db, 3_000);
    fishing.hook({ sessionId: "a", now: 3_001 });

    await playFightUntil(fishing, () => results.length > 0);

    expect(caught).toHaveLength(1);
    expect(results).toHaveLength(1);
    expect(escaped).toHaveLength(0);
    expect(onCatch).toHaveBeenCalledOnce();
  });
});
