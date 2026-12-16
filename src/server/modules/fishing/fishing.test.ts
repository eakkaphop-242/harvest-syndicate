import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parseTiledMap } from "../../../shared/tilemap.js";
import { createMemoryDb } from "../../db/memory-db.js";
import type { Database } from "../../db/types.js";
import type { Tx } from "../../db/types.js";
import type { Stack } from "../../../shared/inventory.js";
import type { Farm } from "../farm/service.js";
import { telemetryEvents } from "../../db/schema/index.js";
import { eq } from "drizzle-orm";
import { createMovement } from "../movement/service.js";
import { createFishing } from "./service.js";

const P = { speedTilesPerSec: 4, hitbox: { w: 20, h: 12 } };

let db: Database, close: () => Promise<void>;
beforeAll(async () => ({ db, close } = await createMemoryDb()));
afterAll(() => close());

describe("I1 fishing server (#212)", () => {
  it("nearshore จับได้บนฝั่ง; offshore ต้องอยู่บนเรือ", async () => {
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
    const movement = createMovement(new Map([["fish-test", map]]), P, { zone: "fish-test", spawn: "start" });
    const p = { zone: "", x: 0, y: 0, facing: "down" as const, moving: false, away: false, boating: false };
    movement.spawn(p, "a");
    Object.assign(p, { x: 80, y: 80 });

    const caught: string[] = [];
    const fishing = createFishing({
      movement,
      farm: {
        putInBackpack: async (_tx: Tx, _playerId: number, stack: Stack) => { caught.push(stack.itemId); },
        markAction: () => {},
      } satisfies Pick<Farm, "putInBackpack" | "markAction">,
      world: { epoch: 0, worldSeed: 1 },
      rng: () => 0,
    });

    const shore = await fishing.cast(db, { sessionId: "a", playerId: 1, now: 1_000 });
    expect(["fish.mullet", "fish.silver-barb", "fish.nile-tilapia", "fish.climbing-perch", "fish.snakeskin-gourami", "fish.clown-knifefish"]).toContain(shore.itemId);
    expect(caught).toContain(shore.itemId);
    const caughtTelemetry = await db.select().from(telemetryEvents).where(eq(telemetryEvents.type, "fishing.catch"));
    expect(caughtTelemetry).toHaveLength(1);

    Object.assign(p, { x: 160, y: 160, boating: false });
    await expect(fishing.cast(db, { sessionId: "a", playerId: 1, now: 20_000 })).rejects.toMatchObject({ code: "fishing.boat_required" });

    p.boating = true;
    await expect(fishing.cast(db, { sessionId: "a", playerId: 1, now: 40_000 })).resolves.toMatchObject({ itemId: expect.any(String) });
  });
});
