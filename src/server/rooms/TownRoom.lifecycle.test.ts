import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Client } from "@colyseus/core";
import { eq } from "drizzle-orm";
import { BoatState } from "../../shared/state.js";
import { parseTiledMap } from "../../shared/tilemap.js";
import { createMemoryDb } from "../db/memory-db.js";
import { inventoryItems, players } from "../db/schema/index.js";
import type { Database } from "../db/types.js";
import { createMovement } from "../modules/movement/service.js";

const mocks = vi.hoisted(() => ({ movement: undefined as unknown, forget: vi.fn(), fishingCancel: vi.fn() }));

vi.mock("../modules/movement/index.js", () => ({ getMovement: () => mocks.movement }));
vi.mock("../core/config.js", () => ({
  config: { RECONNECT_SECONDS: 30, CMD_QUEUE_MAX: 100, CMD_RATE_PER_SEC: 20, CMD_BURST: 40 },
}));
vi.mock("../core/dispatch.js", () => ({
  createDispatcher: () => ({ forget: mocks.forget }),
  playerKey: () => "test-player",
}));
vi.mock("../core/registry.js", () => ({ allMessages: () => [] }));
vi.mock("../modules/fishing/index.js", () => ({
  getFishing: () => ({ cancel: mocks.fishingCancel }),
  setFishingNotifier: vi.fn(),
}));

import { TownRoom } from "./TownRoom.js";

let db: Database;
let close: () => Promise<void>;

beforeAll(async () => ({ db, close } = await createMemoryDb()), 30_000);
afterAll(() => close());

const P = { speedTilesPerSec: 4, hitbox: { w: 20, h: 12 } };
const map = parseTiledMap("lifecycle", {
  width: 8,
  height: 8,
  tilewidth: 32,
  tileheight: 32,
  infinite: false,
  layers: [
    { name: "Ground", type: "tilelayer", width: 8, height: 8, data: Array(64).fill(1) },
    { name: "Water", type: "tilelayer", width: 8, height: 8, data: Array(64).fill(1) },
    { name: "Collision", type: "tilelayer", width: 8, height: 8, data: Array(64).fill(0) },
    { name: "Zones", type: "objectgroup", objects: [
      { id: 1, name: "start", type: "spawn", x: 96, y: 128 },
      { id: 2, name: "dock", type: "boatDock", x: 64, y: 64, width: 128, height: 128 },
    ] },
  ],
});

function createRoomFixture(playerId = 7) {
  const movement = createMovement(new Map([[map.id, map]]), P, { zone: map.id, spawn: "start" });
  mocks.movement = movement;
  const reconnect = { promise: undefined as Promise<unknown> | undefined, resolve: (() => {}) as () => void, reject: (() => {}) as () => void };
  const room = new TownRoom();
  Object.assign(room, {
    byPlayer: new Map(),
    waiting: new Map(),
    kicked: new Set(),
    allowReconnection: () => reconnect.promise,
  });
  const client = { sessionId: "session-a", auth: { playerId }, leave: vi.fn(), send: vi.fn() } as unknown as Client;
  const startReconnect = () => {
    reconnect.promise = new Promise((resolve, reject) => {
      reconnect.resolve = () => resolve(true);
      reconnect.reject = () => reject(new Error("grace expired"));
    });
  };
  return { room, client, movement, reconnect, startReconnect };
}

describe("TownRoom boat connection lifecycle", () => {
  beforeEach(() => {
    mocks.forget.mockClear();
    mocks.fishingCancel.mockClear();
  });

  it("stops a dropped player and resumes the same boat state within reconnect grace", async () => {
    const { room, client, movement, reconnect, startReconnect } = createRoomFixture();
    room.onJoin(client);
    const player = room.state.players.get(client.sessionId)!;
    expect(movement.enterBoat(client.sessionId)).toBe(true);
    room.state.boats.set(client.sessionId, new BoatState());
    startReconnect();

    room.onDrop(client);
    expect(player.away).toBe(true);
    expect(mocks.fishingCancel).toHaveBeenCalledWith({ sessionId: client.sessionId });
    expect(room.state.boats.has(client.sessionId)).toBe(true);
    room.onReconnect(client);
    expect(player.away).toBe(false);
    reconnect.resolve();
    await Promise.resolve();

    expect(room.state.players.get(client.sessionId)).toBe(player);
    expect(room.state.boats.has(client.sessionId)).toBe(true);
    expect(movement.locate(client.sessionId)).toBe(player);
  });

  it("returns a boat to the dock and removes player and boat after grace expires", async () => {
    const { room, client, movement, reconnect, startReconnect } = createRoomFixture();
    room.onJoin(client);
    const player = room.state.players.get(client.sessionId)!;
    expect(movement.enterBoat(client.sessionId)).toBe(true);
    room.state.boats.set(client.sessionId, new BoatState());
    startReconnect();

    room.onDrop(client);
    reconnect.reject();
    room.onLeave(client);
    await Promise.resolve();

    expect(player.boating).toBe(false);
    expect({ zone: player.zone, x: player.x, y: player.y }).toEqual({ zone: map.id, x: 128, y: 192 });
    expect(room.state.players.has(client.sessionId)).toBe(false);
    expect(room.state.boats.has(client.sessionId)).toBe(false);
    expect(movement.locate(client.sessionId)).toBeNull();
    expect(mocks.forget).toHaveBeenCalledOnce();
    expect(mocks.fishingCancel).toHaveBeenCalledTimes(2);
  });

  it("preserves backpack items through a boat reset and disconnect cleanup", async () => {
    const [storedPlayer] = await db.insert(players).values({ name: "boat-lifecycle" }).returning();
    await db.insert(inventoryItems).values({
      playerId: storedPlayer!.id,
      container: "backpack",
      slot: 0,
      itemId: "fish.silver-barb",
      qty: 1,
      star: 1,
    });
    const { room, client, movement, reconnect, startReconnect } = createRoomFixture(storedPlayer!.id);
    room.onJoin(client);
    const player = room.state.players.get(client.sessionId)!;
    expect(movement.enterBoat(client.sessionId)).toBe(true);
    room.state.boats.set(client.sessionId, new BoatState());

    expect(movement.resetBoatsToDock()).toBe(1);
    expect(player.boating).toBe(false);
    expect({ zone: player.zone, x: player.x, y: player.y }).toEqual({ zone: map.id, x: 128, y: 192 });
    startReconnect();
    room.onDrop(client);
    reconnect.reject();
    room.onLeave(client);

    const [item] = await db.select().from(inventoryItems).where(eq(inventoryItems.playerId, storedPlayer!.id));
    expect(item).toMatchObject({ container: "backpack", itemId: "fish.silver-barb", qty: 1 });
  });
});
