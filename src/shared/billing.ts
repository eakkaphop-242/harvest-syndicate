import { BALANCE } from "./balance-config.js";

const HOUR_MS = 60 * 60 * 1_000;
const DAY_MS = BALANCE.billingCycleHours * HOUR_MS;

export interface Bill {
  issuedAtMs: number;
  amount: number;
  paidAtMs?: number;
}

export interface BillStatus {
  phase: "paid" | "grace" | "late";
  lateFee: number;
  graceLeftHours: number;
  warn: boolean;
}

export interface SiloAsset {
  id: number;
  itemId: string;
  marketValue: number;
  freshnessRatio: number;
}

export interface SeizureAsset {
  id: string;
  value: number;
}

export interface SeizureAssets {
  cash: number;
  silo: SiloAsset[];
  livestock: SeizureAsset[];
  extraPlots: SeizureAsset[];
}

export interface SeizurePlan {
  take: {
    cash: number;
    silo: { id: number; value: number }[];
    livestock: SeizureAsset[];
    extraPlots: SeizureAsset[];
  };
  /** ส่วนต่างจากทรัพย์ชิ้นสุดท้ายที่แบ่งไม่ได้ คืนให้ผู้เล่นเป็นเงินสด */
  refundCash: number;
  remainingDebt: number;
}

export interface BillingRules {
  billStatus(bill: Bill, nowMs: number): BillStatus;
  autoPay(cash: number, dueBills: Bill[]): { paid: Bill[]; cashLeft: number };
  planSeizure(debt: number, assets: SeizureAssets): SeizurePlan;
}

/** สถานะและค่าปรับสะสมของบิล ณ รอบตัดบิล; วัน 4 เริ่มคิดค่าปรับที่ครบ 72 ชม. */
export function billStatus(bill: Bill, nowMs: number): BillStatus {
  const { graceRealHours, warnWhenGraceLeftHours, lateFeePerDay, lateFeeCapRatio } = BALANCE.absentPlayer;
  const elapsedMs = nowMs - bill.issuedAtMs;
  const graceLeftHours = Math.max(0, (graceRealHours * HOUR_MS - elapsedMs) / HOUR_MS);
  if (bill.paidAtMs != null && bill.paidAtMs <= nowMs) return { phase: "paid", lateFee: 0, graceLeftHours: 0, warn: false };

  const phase = elapsedMs < graceRealHours * HOUR_MS ? "grace" : "late";
  const warn = phase === "grace" && graceLeftHours <= warnWhenGraceLeftHours;
  if (phase === "grace") return { phase, lateFee: 0, graceLeftHours, warn };

  // At exactly 72h the bill enters day 4 and receives its first daily fee.
  const billDay = Math.floor(elapsedMs / DAY_MS) + 1;
  let feeRatio = 0;
  const firstLateDay = Math.floor(graceRealHours / BALANCE.billingCycleHours) + 1;
  for (let day = firstLateDay; day <= billDay && feeRatio < lateFeeCapRatio; day++) {
    const step = [...lateFeePerDay].reverse().find((entry) => day >= entry.fromDay);
    if (step) feeRatio += step.ratio;
  }
  const cappedRatio = Math.min(feeRatio, lateFeeCapRatio);
  return { phase, lateFee: Math.floor(bill.amount * cappedRatio), graceLeftHours: 0, warn: false };
}

/** จ่ายเต็มใบตามลำดับที่รับเข้ามา (server ส่งเก่าก่อน); หยุดที่ใบแรกที่เงินไม่พอ. */
export function autoPay(cash: number, dueBills: Bill[]): { paid: Bill[]; cashLeft: number } {
  let cashLeft = Math.max(0, Math.floor(cash));
  const paid: Bill[] = [];
  for (const bill of dueBills) {
    const amount = Math.max(0, Math.floor(bill.amount));
    if (amount > cashLeft) break;
    cashLeft -= amount;
    paid.push(bill); // Keep object identity: the DB job maps these objects to rows.
  }
  return { paid, cashLeft };
}

const nonNegative = (amount: number) => Number.isFinite(amount) ? Math.max(0, Math.floor(amount)) : 0;

/**
 * วางแผนยึดตามลำดับ เงินสด → Silo (ชิ้นมูลค่าสูงก่อน) → ปศุสัตว์ → แปลงเสริม.
 * ทรัพย์ชิ้นสุดท้ายยึดทั้งชิ้น; ส่วนที่เกินหนี้ระบุใน refundCash เพื่อคืนเป็นเงินสด.
 */
export function planSeizure(debt: number, assets: SeizureAssets): SeizurePlan {
  let remainingDebt = nonNegative(debt);
  const take: SeizurePlan["take"] = { cash: 0, silo: [], livestock: [], extraPlots: [] };
  let refundCash = 0;

  const applyWholeAsset = (value: number) => {
    const amount = nonNegative(value);
    if (amount === 0 || remainingDebt === 0) return false;
    const applied = Math.min(remainingDebt, amount);
    remainingDebt -= applied;
    refundCash += amount - applied;
    return true;
  };

  take.cash = Math.min(remainingDebt, nonNegative(assets.cash));
  remainingDebt -= take.cash;

  const discount = 1 - BALANCE.seizureAndAuction.seizureValuationDiscountRatio;
  const silo = assets.silo
    .map((asset, index) => {
      const freshness = Number.isFinite(asset.freshnessRatio) ? Math.min(1, Math.max(0, asset.freshnessRatio)) : 0;
      return { asset, index, value: Math.floor(nonNegative(asset.marketValue) * freshness * discount) };
    })
    .sort((a, b) => b.value - a.value || a.index - b.index);
  for (const { asset, value } of silo) {
    if (remainingDebt === 0) break;
    if (applyWholeAsset(value)) take.silo.push({ id: asset.id, value });
  }

  const applyOrdered = (items: SeizureAsset[], output: SeizureAsset[]) => {
    const ordered = items
      .map((asset, index) => ({ asset, index, value: nonNegative(asset.value) }))
      .sort((a, b) => b.value - a.value || a.index - b.index);
    for (const { asset, value } of ordered) {
      if (remainingDebt === 0) break;
      if (applyWholeAsset(value)) output.push({ ...asset, value });
    }
  };
  applyOrdered(assets.livestock, take.livestock);
  applyOrdered(assets.extraPlots, take.extraPlots);

  return { take, refundCash, remainingDebt };
}

export const billingRules: BillingRules = { billStatus, autoPay, planSeizure };
