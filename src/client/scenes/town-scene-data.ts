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

/** ป้ายปิดร้านหน้าร้านเมล็ดพันธุ์ช่วงกลางคืน (#142 — frame เปล่า + UI เขียนข้อความทับ) */
export const SHOP_CLOSED_SIGN_DEF = {
  zone: "town-plaza",
  x: 208,
  y: 446,
  interactRadiusPx: 56,
  messageTh: "ปิด — กลับมาตอนเช้า",
} as const;

export function isShopClosedSignVisible(phase: string): boolean {
  return phase === "night";
}

export function isNearClosedShopSign(zone: string, x: number, y: number, phase: string): boolean {
  if (zone !== SHOP_CLOSED_SIGN_DEF.zone || !isShopClosedSignVisible(phase)) return false;
  return Math.hypot(x - SHOP_CLOSED_SIGN_DEF.x, y - SHOP_CLOSED_SIGN_DEF.y) <= SHOP_CLOSED_SIGN_DEF.interactRadiusPx;
}

export function tileLayerMatrix(data: number[], width: number, height: number): number[][] {
  if (data.length !== width * height) throw new Error("Tile layer data does not match its dimensions");
  return Array.from({ length: height }, (_, y) =>
    data.slice(y * width, (y + 1) * width).map((gid) => gid === 0 ? -1 : gid & 0x1fffffff),
  );
}
