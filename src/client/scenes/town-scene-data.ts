export function tileLayerMatrix(data: number[], width: number, height: number): number[][] {
  if (data.length !== width * height) throw new Error("Tile layer data does not match its dimensions");
  return Array.from({ length: height }, (_, y) =>
    data.slice(y * width, (y + 1) * width).map((gid) => gid === 0 ? -1 : gid & 0x1fffffff),
  );
}
