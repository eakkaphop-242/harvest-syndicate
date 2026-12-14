import { BALANCE } from "./balance-config.js";
import type { Star } from "./crop-harvest.js";
import { parseCropItem } from "./items.js";

/**
 * ความสดของผักที่เก็บแล้ว (#53 · มติ docs/core/14 ข้อ 1.1 แถว ผักเน่าหลังเก็บ) — ฟังก์ชันล้วน คำนวณตอนอ่าน ไม่มี job มาติดป้าย
 * ดาวใน DB = ดาวตอนเก็บเกี่ยวเสมอ · ดาวที่แสดง/ขาย = `freshView().star` (ห้ามเขียนดาวที่ลดแล้วกลับลง DB ไม่งั้นลดซ้ำ)
 */
const S = BALANCE.spoilage;

export type StoreKind = keyof typeof S.rateMultiplier;
/** ช่วงที่อยู่ในที่เก็บหนึ่ง · ไม่มี `toMs` = ยังอยู่ · ตู้เย็นช่วงค้างค่าไฟให้ส่งเป็น `storageBox` */
export interface StoreSegment { kind: StoreKind; fromMs: number; toMs?: number }
export interface Freshness {
  /** ชั่วโมง "เน่า" สะสม = Σ ช่วงเวลา × ตัวคูณที่เก็บ */
  agedHours: number;
  /** ลดดาวไปกี่ระดับ (ลดได้ครั้งเดียว) */
  qualityDrops: 0 | 1;
  rotten: boolean;
}
export type FreshStage = keyof typeof S.freshnessValueMultiplier;

const HOUR = 3_600_000;

const fromHours = (agedHours: number): Freshness =>
  ({ agedHours, qualityDrops: agedHours >= S.dropQualityRealHours ? 1 : 0, rotten: agedHours >= S.rotRealHours });

/** ความสด ณ `nowMs` จากประวัติที่เก็บ */
export const freshness = (segments: readonly StoreSegment[], nowMs: number): Freshness =>
  fromHours(segments.reduce((h, s) => h + Math.max(0, Math.min(s.toMs ?? nowMs, nowMs) - s.fromMs) / HOUR * S.rateMultiplier[s.kind], 0));

/** ดาวหลังคิดความสด: ลดแล้วไม่ต่ำกว่า 1★ */
export const effectiveQuality = (q: Star, f: Pick<Freshness, "qualityDrops" | "rotten">): Star | "rotten" =>
  f.rotten ? "rotten" : (Math.max(1, q - f.qualityDrops) as Star);

/** ขั้นความสดของกอง — เฉพาะผัก ของอื่น (เมล็ด/ปุ๋ย/เครื่องมือ) สดเสมอ */
export function freshStage(s: { itemId: string; rotten: boolean; agedHours: number }): FreshStage {
  if (s.rotten) return "rotten";
  if (parseCropItem(s.itemId)?.kind !== "crop") return "fresh";
  const f = fromHours(s.agedHours);
  return f.rotten ? "rotten" : f.qualityDrops ? "downgraded" : "fresh";
}

/** แถวของใน DB: อายุสะสม `agedSeconds` ณ `agedAt` แล้วเดินต่อด้วยอัตราของที่เก็บปัจจุบัน */
export interface AgedRow { itemId: string; star: number | null; rotten: boolean; agedSeconds: number; agedAt: Date }

/** อายุสะสม ณ `nowMs` (ชม.) — ย้ายที่เก็บ/แยกกอง ให้เขียนค่านี้ × 3600 ลง `aged_seconds` แล้วตั้ง `aged_at` = ตอนย้าย */
export const agedHoursAt = (r: Pick<AgedRow, "agedSeconds" | "agedAt">, kind: StoreKind, nowMs: number): number =>
  r.agedSeconds / 3600 + freshness([{ kind, fromMs: r.agedAt.getTime() }], nowMs).agedHours;

/** ของแถวนี้ตอนนี้เป็นอย่างไร: ขั้นความสด + ดาวหลังลด (ใช้กับทุกที่ที่แสดงหรือตีราคา) */
export function freshView(r: AgedRow, kind: StoreKind, nowMs: number): { stage: FreshStage; star: Star | null; rotten: boolean; agedHours: number } {
  const agedHours = agedHoursAt(r, kind, nowMs);
  const stage = freshStage({ itemId: r.itemId, rotten: r.rotten, agedHours });
  const drop = stage === "fresh" ? 0 : 1;
  return { stage, star: r.star == null ? null : (Math.max(1, r.star - drop) as Star), rotten: stage === "rotten", agedHours };
}

/** ตัวคูณมูลค่าตามความสด — ใช้ตีราคายึด Silo เท่านั้น (คูณกับราคาตามดาวเดิม · ราคาขายปกติใช้ดาวที่ลดแล้ว ไม่คูณตัวนี้) */
export const freshnessValueRatio = (stage: FreshStage): number => S.freshnessValueMultiplier[stage];
