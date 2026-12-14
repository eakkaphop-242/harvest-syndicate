import { BALANCE } from "./balance-config.js";
import type { CropSlot, FertilizerKind } from "./items.js";

/**
 * พืชโตแบบ lazy (#51 · มติ docs/core/14 ข้อ 1.1 แถว รดน้ำ/เปลี่ยนฤดู/ปุ๋ย) — ฟังก์ชันล้วน ไม่มี tick รายต้น ไม่แตะ DB
 * คำนวณจากเวลาหว่าน/เก็บล่าสุด + ช่วงที่ดินชุ่ม ตัวเลขทุกตัวมาจาก `BALANCE.crops`
 */

/** ช่วงดินชุ่ม `[fromMs, toMs)` — รดน้ำ 1 ครั้ง = +24 ชม. (ปุ๋ยปลา 36) · ฝน/พายุ/หิมะ = ทั้งวันจริงนั้น (ผู้เรียกเป็นคนสร้าง) */
export interface WetInterval { fromMs: number; toMs: number }
export interface PlotInput {
  slot: CropSlot;
  plantedAtMs: number;
  /** พืชเก็บซ้ำ: เวลาเก็บครั้งล่าสุด = เริ่มรอบใหม่ */
  lastHarvestAtMs?: number;
  wet: readonly WetInterval[];
  fertilizer?: FertilizerKind;
  /** เวลาสิ้นฤดูของพืชต้นนี้ — หลังจากนี้หยุดโต ครบผ่อนผันแล้วเหี่ยว · ไม่ส่ง = ไม่คิดเรื่องฤดู */
  seasonEndMs?: number;
}
export interface PlotState {
  /** เวลาที่โตจริงในรอบนี้ (นับเฉพาะตอนดินชุ่มและยังไม่สิ้นฤดู) */
  grownMs: number;
  /** 0–1 */
  progress: number;
  /** สุกพร้อมเก็บ (เหี่ยวแล้ว = false) */
  ready: boolean;
  /** ตอนนี้ดินแห้ง */
  dry: boolean;
  /**
   * รดครบตลอดช่วงโตของรอบนี้ (#52 ใช้ตัดสินดาว): รดครั้งแรกทันผ่อนผัน แล้วดินไม่แห้งเลยจนสุก · แห้งหลังสุกแล้วไม่เป็นไร
   * ยังไม่สุก = "จนถึงตอนนี้ยังไม่พลาด"
   */
  wateredWholeTime: boolean;
  /** ค้างแปลงเกินผ่อนผันเปลี่ยนฤดู → เก็บไม่ได้แล้ว */
  withered: boolean;
}

const MIN_MS = 60_000, HOUR_MS = 3_600_000;

/** รวมช่วงที่ซ้อนหรือติดกัน เรียงตามเวลา (รดซ้ำไม่นับซ้อน) · ช่วงที่ยาว ≤ 0 ตัดทิ้ง · ไม่แก้ของเดิม */
export function mergeWetIntervals(list: readonly WetInterval[]): WetInterval[] {
  const out: WetInterval[] = [];
  for (const w of list.filter((x) => x.toMs > x.fromMs).sort((a, b) => a.fromMs - b.fromMs)) {
    const last = out.at(-1);
    if (last && w.fromMs <= last.toMs) last.toMs = Math.max(last.toMs, w.toMs);
    else out.push({ fromMs: w.fromMs, toMs: w.toMs });
  }
  return out;
}

/** เวลาโตที่ต้องใช้ในรอบนี้ — ปุ๋ยหมักลดเฉพาะรอบโตแรก ไม่ลดรอบเก็บซ้ำ */
export function growNeedMs(slot: CropSlot, regrowing: boolean, fertilizer?: FertilizerKind): number {
  const s = BALANCE.crops.slots[slot];
  if (regrowing && "regrowRealMinutes" in s) return s.regrowRealMinutes * MIN_MS;
  const mult = fertilizer === "compost" ? BALANCE.crops.fertilizer.compost.growTimeMultiplier : 1;
  return Math.round(s.growRealMinutes * MIN_MS * mult);
}

export function plotState(p: PlotInput, nowMs: number): PlotState {
  const start = p.lastHarvestAtMs ?? p.plantedAtMs;
  const need = growNeedMs(p.slot, p.lastHarvestAtMs != null, p.fertilizer);
  const seasonEnd = p.seasonEndMs ?? Infinity;
  const until = Math.min(nowMs, seasonEnd); // โตได้ถึงแค่นี้
  const wet = mergeWetIntervals(p.wet);

  let grownMs = 0;
  let readyAt = Infinity;
  for (const w of wet) {
    const from = Math.max(w.fromMs, start), span = Math.min(w.toMs, until) - from;
    if (span <= 0) continue;
    if (grownMs < need && grownMs + span >= need) readyAt = from + (need - grownMs);
    grownMs += span;
  }
  grownMs = Math.min(grownMs, need);

  // รดครบ = ช่วงชุ่มแรกของรอบเริ่มทันผ่อนผัน และยาวต่อเนื่องถึงตอนสุก (หรือถึงตอนนี้ถ้ายังไม่สุก)
  const graceEnd = start + BALANCE.crops.firstWaterGraceRealMinutes * MIN_MS;
  const first = wet.find((w) => w.toMs > start && w.fromMs <= nowMs);
  const wateredWholeTime = first ? first.fromMs <= graceEnd && first.toMs >= Math.min(until, readyAt) : nowMs <= graceEnd;

  const withered = nowMs >= seasonEnd + BALANCE.crops.seasonChangeGraceRealHours * HOUR_MS;
  return {
    grownMs,
    progress: grownMs / need,
    ready: grownMs >= need && !withered,
    dry: !wet.some((w) => w.fromMs <= nowMs && nowMs < w.toMs),
    wateredWholeTime,
    withered,
  };
}
