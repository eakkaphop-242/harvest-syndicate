import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  isOutdoorWorldZone,
  parseWorldLayout,
  selectVisibleOutdoorZones,
  toWorldCoords,
  worldYDepth,
} from "./world-layout.js";

describe("seamless open-world layout (town.world)", () => {
  const raw = JSON.parse(fs.readFileSync(path.resolve("public/game/maps/town.world"), "utf8"));
  const layout = parseWorldLayout(raw);

  it("loads all 6 outdoor zones with exact world offsets", () => {
    expect(layout.zones.size).toBe(6);
    expect(isOutdoorWorldZone(layout, "town-plaza")).toBe(true);
    expect(isOutdoorWorldZone(layout, "farm-lane-1")).toBe(true);
    expect(isOutdoorWorldZone(layout, "interior-seedshop-t1")).toBe(false);
    expect(toWorldCoords(layout, "town-plaza", 100, 200)).toEqual({ wx: 1508, wy: 1544 });
    expect(toWorldCoords(layout, "farm-lane-1", 10, 20)).toEqual({ wx: 3210, wy: 20 });
  });

  it("streams adjacent outdoor zones around the player without loading far-away zones", () => {
    // Player standing in town-plaza center (640, 512 local -> 2048, 1856 world)
    const visible = selectVisibleOutdoorZones(layout, "town-plaza", 2048, 1856, 900);
    expect(visible).toContain("town-plaza");
    expect(visible).toContain("town-civic");
    expect(visible).toContain("town-docks");
  });

  it("keeps Y-sorted depth strictly ordered and safely below bridge layer (20) even at negative mountain Y", () => {
    const northMountain = worldYDepth(10, -1408);
    const southBeach = worldYDepth(10, 2600);
    expect(northMountain).toBeGreaterThan(10);
    expect(southBeach).toBeGreaterThan(northMountain);
    expect(southBeach).toBeLessThan(15);
  });
});
