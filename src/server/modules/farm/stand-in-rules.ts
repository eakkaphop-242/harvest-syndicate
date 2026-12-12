import { BALANCE } from "../../../shared/balance-config.js";
import type { FarmRules, Stack, WetInterval } from "./rules.js";

/**
 * ⚠️ กติกา "ตัวแทน" สำหรับเทสต์และ `pnpm try:farm` เท่านั้น — ไม่ใช่กติกาจริง ห้ามใช้ใน server
 * ของจริงคือ PR ของทีมใน #75 (server ใช้ `shared/stamina.ts` จริงแล้ว · ตัวแทนนี้ไม่ฟื้นเพื่อให้เทสเดิมได้ค่าคงที่)/#51/#52/#77/#79 · ที่นี่ทำแบบง่ายที่สุดพอให้ลองทางเดินของ server ได้:
 * - Stamina: ไม่ฟื้น แค่หักค่าแรงจาก BALANCE.stamina.cost
 * - การโต: นับเวลาที่ดินชุ่มตั้งแต่เริ่มรอบ ครบ growRealMinutes (รอบเก็บซ้ำใช้ regrowRealMinutes) = สุก · ไม่คิดปุ๋ย/เปลี่ยนฤดู
 * - รดครบ: ดินชุ่มต่อเนื่องตั้งแต่เริ่มรอบจนสุก (ไม่มีผ่อนผันหว่าน→รด)
 * - เก็บเกี่ยว: ได้ 1 ผล (regrow ได้ yieldPerHarvest) · รดครบ = ผลแรก 4★ ที่เหลือ 3★ · ไม่ครบ = 1★ ทุกผล (ไม่สุ่ม)
 * - กระเป๋า: รวมกองเดียวกันได้ถึง stackSize ไม่งั้นช่องว่างแรก
 */
export function standInFarmRules(): FarmRules & { calls: { rollHarvest: unknown[][] } } {
  const calls = { rollHarvest: [] as unknown[][] };
  const merge = (list: WetInterval[]) => {
    const out: WetInterval[] = [];
    for (const w of [...list].sort((a, b) => a.fromMs - b.fromMs)) {
      const last = out.at(-1);
      if (last && w.fromMs <= last.toMs) last.toMs = Math.max(last.toMs, w.toMs);
      else out.push({ ...w });
    }
    return out;
  };
  return {
    calls,
    spend(s, action, nowMs) {
      const cost = BALANCE.stamina.cost[action];
      return s.value >= cost ? { ok: true, next: { value: s.value - cost, updatedAtMs: nowMs } } : { ok: false, code: "NOT_ENOUGH" };
    },
    mergeWetIntervals: merge,
    plotState(p, nowMs) {
      const slot = BALANCE.crops.slots[p.slot];
      const start = p.lastHarvestAtMs ?? p.plantedAtMs;
      const needMs = (p.lastHarvestAtMs != null && "regrowRealMinutes" in slot ? slot.regrowRealMinutes : slot.growRealMinutes) * 60_000;
      let grownMs = 0;
      for (const w of merge(p.wet)) grownMs += Math.max(0, Math.min(w.toMs, nowMs) - Math.max(w.fromMs, start));
      const wet = merge(p.wet);
      const dry = !wet.some((w) => w.fromMs <= nowMs && nowMs < w.toMs);
      const run = wet.find((w) => w.fromMs <= start && start < w.toMs);
      const wateredWholeTime = !!run && run.toMs - start >= needMs;
      return { grownMs, progress: Math.min(1, grownMs / needMs), ready: grownMs >= needMs, dry, wateredWholeTime };
    },
    rollHarvest(slot, wateredWholeTime, ...rest) {
      calls.rollHarvest.push([slot, wateredWholeTime, ...rest.slice(0, 2)]);
      const s = BALANCE.crops.slots[slot];
      const count = "yieldPerHarvest" in s ? s.yieldPerHarvest : 1;
      return { stars: Array.from({ length: count }, (_, i) => (wateredWholeTime ? (i === 0 ? 4 : 3) : 1)) };
    },
    backpackSlots: () => BALANCE.storage.backpack.startSlots,
    addToBackpack(slots, s: Stack) {
      const max = BALANCE.storage.backpack.stackSize;
      const next = slots.map((x) => (x ? { ...x } : null));
      const same = next.findIndex((x) => x && x.itemId === s.itemId && x.star === s.star && x.rotten === s.rotten && x.count + s.count <= max);
      if (same >= 0) { const x = next[same]!; x.count += s.count; x.agedHours = Math.max(x.agedHours, s.agedHours); return { slots: next, overflow: null }; }
      const empty = next.indexOf(null);
      if (empty < 0) return { slots, overflow: s };
      next[empty] = { ...s };
      return { slots: next, overflow: null };
    },
    canFertilize(tile, _f) {
      if (!tile.tilled) return { ok: false, code: "NOT_TILLED" };
      if (tile.fertilizer) return { ok: false, code: "ALREADY_FERTILIZED" };
      return { ok: true };
    },
  };
}
