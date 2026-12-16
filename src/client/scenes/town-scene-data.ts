import type { BoatFacing } from "../../shared/state.js";

const BOAT_FACING_FRAMES: Record<BoatFacing, number> = {
  up: 0,
  "up-right": 1,
  right: 2,
  "down-right": 3,
  down: 4,
  "down-left": 5,
  left: 6,
  "up-left": 7,
};

export function boatFrameIndex(facing: BoatFacing): number {
  return BOAT_FACING_FRAMES[facing];
}

export function tileLayerMatrix(data: number[], width: number, height: number): number[][] {
  if (data.length !== width * height) throw new Error("Tile layer data does not match its dimensions");
  return Array.from({ length: height }, (_, y) =>
    data.slice(y * width, (y + 1) * width).map((gid) => gid === 0 ? -1 : gid & 0x1fffffff),
  );
}
