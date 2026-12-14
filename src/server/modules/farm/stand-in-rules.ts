import { BALANCE } from "../../../shared/balance-config.js";
import { mergeWetIntervals, plotState } from "../../../shared/crop-growth.js";
import { addToBackpack, backpackSlots } from "../../../shared/inventory.js";
import type { FarmRules } from "./rules.js";

/**
 * ⚠️ กติกา "ตัวแทน" สำหรับเทสต์และ `pnpm try:farm` เท่านั้น — ไม่ใช่กติกาจริง ห้ามใช้ใน server
 * ของจริงคือ PR ของทีมใน #75 (server ใช้ `shared/stamina.ts` จริงแล้ว · ตัวแทนนี้ไม่ฟื้นเพื่อให้เทสเดิมได้ค่าคงที่)/#52/#79 · ที่นี่ทำแบบง่ายที่สุดพอให้ลองทางเดินของ server ได้:
 * - Stamina: ไม่ฟื้น แค่หักค่าแรงจาก BALANCE.stamina.cost
 * - การโต: **ใช้ของจริง** (`shared/crop-growth.ts` #51 — ผลคงที่อยู่แล้ว ไม่มีสุ่ม)
 * - เก็บเกี่ยว: ได้ 1 ผล (regrow ได้ yieldPerHarvest) · รดครบ = ผลแรก 4★ ที่เหลือ 3★ · ไม่ครบ = 1★ ทุกผล (ไม่สุ่ม)
 * - กระเป๋า: **ใช้ของจริง** (`shared/inventory.ts` #77)
 */
export function standInFarmRules(): FarmRules & { calls: { rollHarvest: unknown[][] } } {
  const calls = { rollHarvest: [] as unknown[][] };
  return {
    calls,
    spend(s, action, nowMs) {
      const cost = BALANCE.stamina.cost[action];
      return s.value >= cost ? { ok: true, next: { value: s.value - cost, updatedAtMs: nowMs } } : { ok: false, code: "NOT_ENOUGH" };
    },
    mergeWetIntervals,
    plotState,
    rollHarvest(slot, wateredWholeTime, ...rest) {
      calls.rollHarvest.push([slot, wateredWholeTime, ...rest.slice(0, 2)]);
      const s = BALANCE.crops.slots[slot];
      const count = "yieldPerHarvest" in s ? s.yieldPerHarvest : 1;
      return { stars: Array.from({ length: count }, (_, i) => (wateredWholeTime ? (i === 0 ? 4 : 3) : 1)) };
    },
    backpackSlots,
    addToBackpack,
    canFertilize(tile, _f) {
      if (!tile.tilled) return { ok: false, code: "NOT_TILLED" };
      if (tile.fertilizer) return { ok: false, code: "ALREADY_FERTILIZED" };
      return { ok: true };
    },
  };
}
