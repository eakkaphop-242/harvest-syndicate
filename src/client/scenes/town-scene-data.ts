import type { BoatFacing } from "../../shared/state.js";

const BOAT_FACING_ORDER: readonly BoatFacing[] = [
  "up",
  "up-right",
  "right",
  "down-right",
  "down",
  "down-left",
  "left",
  "up-left",
];

export function rowboatFrameForFacing(facing: string): number {
  const frame = BOAT_FACING_ORDER.findIndex((direction) => direction === facing);
  return frame < 0 ? BOAT_FACING_ORDER.indexOf("down") : frame;
}

export function tileLayerMatrix(data: number[], width: number, height: number): number[][] {
  if (data.length !== width * height) throw new Error("Tile layer data does not match its dimensions");
  return Array.from({ length: height }, (_, y) =>
    data.slice(y * width, (y + 1) * width).map((gid) => gid === 0 ? -1 : gid & 0x1fffffff),
  );
}
