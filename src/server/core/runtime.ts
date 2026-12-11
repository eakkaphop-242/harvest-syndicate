import type { Database } from "../db/types.js";

/** ของที่บูตเสร็จแล้ว (DB + สถานะโลก) — โมดูลอ่านผ่าน `runtime()` หลังบูต */
export interface Runtime {
  db: Database;
  world: { epoch: number; worldSeed: number; cycleNo: number };
}

let current: Runtime | null = null;
export const setRuntime = (r: Runtime) => void (current = r);
export function runtime(): Runtime {
  if (!current) throw new Error("runtime not ready (เรียกก่อนบูตเสร็จ)");
  return current;
}
