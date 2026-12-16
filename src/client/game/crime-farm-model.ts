import { BALANCE } from "../../shared/balance-config.js";
import { describeItemTh } from "./economy-model.js";
import type { FarmTileView } from "./game-hud-model.js";

export interface CropInspectorInfo {
  titleTh: string;
  statusTh: string;
  tone: "ready" | "growing" | "withered" | "tilled";
  moistureTh: string;
  moistureOk: boolean;
  fertilizerTh: string | null;
}

const FERT_SHORT_TH: Record<string, string> = {
  compost: "ปุ๋ยหมัก (+โตไว 10%)",
  manure: "ปุ๋ยคอก (+โอกาสดาว)",
  fishEmulsion: "ปุ๋ยปลา (+5★ & ชุ่มนาน)",
};

/** สร้างข้อมูล Tooltip สำหรับช่องดิน/ผักที่ผู้เล่นกำลังยืนหันหน้าเข้าหา */
export function buildCropInspector(tile: FarmTileView | null): CropInspectorInfo | null {
  if (!tile) return null;
  const moistureTh = tile.watered ? "ดินชุ่มน้ำ" : "ดินแห้ง · รดน้ำ [2]";
  const fertilizerTh = tile.fertilizer ? (FERT_SHORT_TH[tile.fertilizer] ?? tile.fertilizer) : null;

  if (!tile.cropId) {
    return {
      titleTh: "แปลงดินพรวนแล้ว",
      statusTh: "พร้อมหว่านเมล็ด หรือใส่ปุ๋ยก่อนหว่าน",
      tone: "tilled",
      moistureTh,
      moistureOk: tile.watered,
      fertilizerTh,
    };
  }

  const desc = describeItemTh(tile.cropId);
  if (tile.withered) {
    return {
      titleTh: `${desc.nameTh} (เหี่ยว)`,
      statusTh: "กด Space / F เก็บกวาดเป็นผักเน่าไว้ทำปุ๋ยหมัก",
      tone: "withered",
      moistureTh,
      moistureOk: tile.watered,
      fertilizerTh,
    };
  }
  if (tile.ready) {
    return {
      titleTh: desc.nameTh,
      statusTh: "สุกพร้อมเก็บเกี่ยว! (กด Space / F / คลิกขวา)",
      tone: "ready",
      moistureTh,
      moistureOk: tile.watered,
      fertilizerTh,
    };
  }

  const pct = Math.max(0, Math.min(99, Math.round(tile.progress * 100)));
  return {
    titleTh: desc.nameTh,
    statusTh: `กำลังเติบโต ${pct}%`,
    tone: "growing",
    moistureTh,
    moistureOk: tile.watered,
    fertilizerTh,
  };
}

export interface TheftCastState {
  targetKind: "crop" | "shippingBin";
  tileX: number;
  tileY: number;
  startedAtMs: number;
  durationMs: number;
}

export interface RaidAlertState {
  zone: string;
  plot: number;
  target: "crop" | "shippingBin";
  startedAtMs: number;
}

export function theftDurationMs(targetKind: "crop" | "shippingBin"): number {
  const sec = targetKind === "shippingBin" ? BALANCE.theft.castSecondsShippingBin : BALANCE.theft.castSecondsCrop;
  return sec * 1000;
}

export function formatTheftEndedMessage(reason?: string): { text: string; isError: boolean } {
  switch (reason) {
    case "success":
      return { text: "ขโมยสำเร็จ! รีบหนีก่อนเจ้าของแปลงมาเจอ!", isError: false };
    case "swatted":
      return { text: "โดนเจ้าของแปลงหวดไล่! การขโมยถูกยกเลิกและติดสถานะเดินช้า", isError: true };
    case "cancelled":
      return { text: "ยกเลิกการขโมยแล้ว", isError: false };
    case "moved":
      return { text: "เดินห่างจากเป้าหมาย — ยกเลิกการขโมยอัตโนมัติ", isError: true };
    case "interrupted":
      return { text: "เป้าหมายหายไปก่อนร่ายจบ", isError: true };
    default:
      return { text: "การขโมยสิ้นสุดลงแล้ว", isError: false };
  }
}

export function formatPlotOwnerLabel(plotNum: number, ownerName: string): string {
  const clean = ownerName.trim();
  return clean ? `แปลง ${plotNum} · ${clean}` : `แปลง ${plotNum} · ว่าง`;
}
