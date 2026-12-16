import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  BUILDING_SPRITES,
  PROP_SPRITES,
  allWorldSpritesheets,
  resolveLotBuilding,
  type BuildingsManifest,
} from "./world-sprites.js";

const PUBLIC_DIR = resolve(process.cwd(), "public");
const BUILDINGS_JSON = resolve(PUBLIC_DIR, "game/maps/buildings.json");

describe("world exterior sprites catalog", () => {
  it("every building & prop spritesheet exists on disk and divides cleanly by its frameWidth/frameHeight", async () => {
    for (const spec of allWorldSpritesheets()) {
      const diskPath = resolve(PUBLIC_DIR, spec.url.replace(/^\//, ""));
      expect(existsSync(diskPath), `${spec.key} missing at ${diskPath}`).toBe(true);
      const meta = await sharp(diskPath).metadata();
      expect(meta.width! % spec.frameWidth, `${spec.key} width ${meta.width} % ${spec.frameWidth}`).toBe(0);
      expect(meta.height! % spec.frameHeight, `${spec.key} height ${meta.height} % ${spec.frameHeight}`).toBe(0);
    }
  });

  it("resolves every non-null lot in buildings.json and farm-lane player houses", () => {
    const manifest = JSON.parse(readFileSync(BUILDINGS_JSON, "utf8")) as BuildingsManifest;
    for (const [zone, lots] of Object.entries(manifest.lots)) {
      for (const [lotName, buildingId] of Object.entries(lots)) {
        const resolved = resolveLotBuilding(manifest, zone, lotName);
        if (buildingId === null) {
          expect(resolved).toBeNull();
        } else {
          expect(resolved, `${zone}/${lotName} -> ${buildingId}`).not.toBeNull();
        }
      }
    }
    expect(resolveLotBuilding(manifest, "farm-lane-1", "home-1")).toEqual(BUILDING_SPRITES["player-house"]);
    expect(PROP_SPRITES["tree-0"]).toBeDefined();
    expect(PROP_SPRITES.fountain).toBeDefined();
  });

  it("maps every outdoor Props object across all 6 world zones to PROP_SPRITES (zero unmappedProps)", () => {
    const zones = ["town-plaza", "town-civic", "farm-lane-1", "town-docks", "beach", "mountain"];
    const missing: string[] = [];
    for (const z of zones) {
      const map = JSON.parse(readFileSync(resolve(PUBLIC_DIR, `game/maps/${z}.tmj`), "utf8")) as {
        layers: Array<{ name: string; type: string; objects?: Array<{ name?: string; visible?: boolean }> }>;
      };
      const props = map.layers.find((l) => l.name === "Props" && l.type === "objectgroup")?.objects ?? [];
      for (const o of props) {
        if (o.visible !== false && o.name && !PROP_SPRITES[o.name]) {
          missing.push(`${z}:${o.name}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });
});
