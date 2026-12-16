import { describe, expect, it } from "vitest";
import { tileLayerMatrix } from "./town-scene-data.js";

describe("TownScene tile layer conversion", () => {
  it("preserves tile gids and converts empty cells for Phaser", () => {
    expect(tileLayerMatrix([0, 1, 2, 0x80000003], 2, 2)).toEqual([
      [-1, 1],
      [2, 3],
    ]);
  });

  it("rejects malformed layer data instead of rendering a partial map", () => {
    expect(() => tileLayerMatrix([1, 2, 3], 2, 2)).toThrow("Tile layer data does not match its dimensions");
  });
});
