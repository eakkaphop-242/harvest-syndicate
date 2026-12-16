import { describe, expect, it } from "vitest";
import type { BoatFacing } from "../../shared/state.js";
import { boatFrameIndex, tileLayerMatrix } from "./town-scene-data.js";

describe("TownScene tile layer conversion", () => {
  it("preserves tile gids and converts empty cells for Phaser", () => {
    expect(tileLayerMatrix([0, 1, 2, 0x80000003], 2, 2)).toEqual([
      [-1, 1],
      [2, 3],
    ]);
  });

  describe("TownScene boat direction frames", () => {
    it("maps the eight server boat facings to their spritesheet frames", () => {
      const facings: BoatFacing[] = [
        "up",
        "up-right",
        "right",
        "down-right",
        "down",
        "down-left",
        "left",
        "up-left",
      ];
      expect(facings.map(boatFrameIndex)).toEqual([
        0, 1, 2, 3, 4, 5, 6, 7,
      ]);
    });
  });

  it("rejects malformed layer data instead of rendering a partial map", () => {
    expect(() => tileLayerMatrix([1, 2, 3], 2, 2)).toThrow("Tile layer data does not match its dimensions");
  });
});
