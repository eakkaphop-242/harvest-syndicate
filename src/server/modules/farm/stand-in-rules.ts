import { BALANCE } from "../../../shared/balance-config.js";
import { mergeWetIntervals, plotState } from "../../../shared/crop-growth.js";
import { canFertilize } from "../../../shared/fertilizer.js";
import { addToBackpack, backpackSlots } from "../../../shared/inventory.js";
import type { FarmRules } from "./rules.js";

/**
 * ⚠️ กติกา "ตัวแทน" สำหรับเทสต์และสคริปต์ลองเท่านั้น (ให้ผลคงที่) — ห้ามใช้ใน server · แทนแค่ 2 ตัว ที่เหลือใช้ของจริง:
 * - Stamina: ไม่ฟื้น แค่หักค่าแรงจาก BALANCE.stamina.cost
 * - เก็บเกี่ยว: ได้ 1 ผล (regrow ได้ yieldPerHarvest) · รดครบ = ผลแรก 4★ ที่เหลือ 3★ · ไม่ครบ = 1★ ทุกผล (ไม่สุ่ม)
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
    canFertilize,
  };
}
