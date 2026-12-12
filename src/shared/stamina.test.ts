import { describe, expect, it } from "vitest";
import { BALANCE } from "./balance-config.js";
import { settleStamina, spend, staminaNow, staminaSpentInWindow, type StaminaAction, type StaminaSpendRecord, type StaminaState } from "./stamina.js";

const H = 3_600_000;
const { max, regenPerRealHour: regen, cost } = BALANCE.stamina;
/** เวลาที่ฟื้นจาก 0 ถึงเต็มพอดี (ms) */
const FULL_MS = (max / regen) * H;
const T0 = 1_800_000_000_000;
const at = (value: number, updatedAtMs = T0): StaminaState => ({ value, updatedAtMs });
const actions = Object.keys(cost) as StaminaAction[];

describe("staminaNow — ฟื้น lazy จาก timestamp", () => {
  it("ฟื้นตามอัตราต่อชั่วโมงจริง (ไม่ปัดเป็นก้อน)", () => {
    expect(staminaNow(at(0), T0 + H)).toBe(regen);
    expect(staminaNow(at(0), T0 + H / 2)).toBe(regen / 2);
    expect(staminaNow(at(10), T0 + 2 * H)).toBe(10 + 2 * regen);
  });

  it("ฟื้นจาก 0 ถึงเต็มพอดีเมื่อครบ max ÷ อัตรา ชม. (ไม่คลาดจากทศนิยม)", () => {
    expect(staminaNow(at(0), T0 + FULL_MS)).toBe(max);
    expect(staminaNow(at(0), T0 + FULL_MS - 1)).toBeLessThan(max);
  });

  it("ตันที่ max ไม่ว่าทิ้งไว้นานแค่ไหน (ข้ามเดือน/เวลาเป็นอนันต์)", () => {
    expect(staminaNow(at(0), T0 + FULL_MS * 50)).toBe(max);
    expect(staminaNow(at(max - 1), T0 + H)).toBe(max);
    expect(staminaNow(at(max), T0 + 10 * H)).toBe(max);
  });

  it("เวลาเท่าเดิม = ค่าเดิม", () => {
    expect(staminaNow(at(37), T0)).toBe(37);
  });

  it("เวลาถอยหลัง (now < updatedAt) ไม่ติดลบ ไม่ลดค่า ไม่ฟื้นเพิ่ม", () => {
    expect(staminaNow(at(40), T0 - H)).toBe(40);
    expect(staminaNow(at(0), T0 - 100 * H)).toBe(0);
  });

  it("regenBlocked (หิวหมด) = หยุดฟื้น ค่าคงเดิมไม่ว่าเวลาผ่านไปเท่าไร", () => {
    expect(staminaNow(at(20), T0 + 10 * H, { regenBlocked: true })).toBe(20);
    expect(staminaNow(at(20), T0 + 10 * H, { regenBlocked: false })).toBe(max);
    expect(staminaNow(at(20), T0 + 10 * H, {})).toBe(max);
  });
});

describe("spend — หักค่าแรงต่อ Action", () => {
  it.each(actions)("%s หักตาม BALANCE.stamina.cost จากหลอดเต็ม", (action) => {
    const r = spend(at(max), action, T0);
    expect(r).toEqual({ ok: true, next: { value: max - cost[action], updatedAtMs: T0 } });
  });

  it("ฟื้นก่อนแล้วค่อยหัก · เวลาอัปเดตเป็น now", () => {
    const r = spend(at(0), "till", T0 + H);
    expect(r).toEqual({ ok: true, next: { value: regen - cost.till, updatedAtMs: T0 + H } });
  });

  it("หลอดพอดีค่าแรงพอดี = ผ่าน เหลือ 0 (ไม่ใช่ไม่พอ)", () => {
    for (const a of actions) {
      expect(spend(at(cost[a]), a, T0)).toEqual({ ok: true, next: { value: 0, updatedAtMs: T0 } });
    }
  });

  it("ขาดไปนิดเดียว = NOT_ENOUGH", () => {
    for (const a of actions) {
      expect(spend(at(cost[a] - 0.001), a, T0)).toEqual({ ok: false, code: "NOT_ENOUGH" });
    }
    expect(spend(at(0), "stealCast", T0)).toEqual({ ok: false, code: "NOT_ENOUGH" });
  });

  it("ไม่พอตอนนี้แต่รอฟื้นแล้วพอ", () => {
    const need = cost.stealCast;
    expect(spend(at(0), "stealCast", T0 + ((need - 0.5) / regen) * H).ok).toBe(false);
    expect(spend(at(0), "stealCast", T0 + (need / regen) * H).ok).toBe(true);
  });

  it("regenBlocked: ใช้ค่าที่เก็บไว้ ไม่นับฟื้นช่วงที่ผ่านมา", () => {
    expect(spend(at(1), "till", T0 + 10 * H, { regenBlocked: true })).toEqual({ ok: false, code: "NOT_ENOUGH" });
    expect(spend(at(5), "till", T0 + 10 * H, { regenBlocked: true })).toEqual({ ok: true, next: { value: 5 - cost.till, updatedAtMs: T0 + 10 * H } });
  });

  it("เวลาถอยหลัง: หักจากค่าเดิม และไม่ถอย updatedAt (กันฟื้นซ้ำสองรอบตอนเวลากลับมา)", () => {
    const r = spend(at(50), "till", T0 - H);
    expect(r).toEqual({ ok: true, next: { value: 50 - cost.till, updatedAtMs: T0 } });
    if (r.ok) expect(staminaNow(r.next, T0 + H)).toBe(50 - cost.till + regen);
  });

  it("ไม่แก้ state ที่ส่งเข้ามา", () => {
    const s = at(30);
    spend(s, "chop", T0 + H);
    expect(s).toEqual({ value: 30, updatedAtMs: T0 });
  });

  it("หักต่อเนื่องจนหมด: ร่ายขโมยเต็มหลอดได้ ⌊max ÷ cost⌋ ครั้ง แล้วไม่พอ", () => {
    let s = at(max);
    let n = 0;
    for (;;) {
      const r = spend(s, "stealCast", T0);
      if (!r.ok) break;
      s = r.next;
      n++;
    }
    expect(n).toBe(Math.floor(max / cost.stealCast));
    expect(s.value).toBe(max - n * cost.stealCast);
  });

  it("ฟื้นจาก 0 → เต็ม → หักได้เต็มค่า (วงจรฟื้น-ใช้)", () => {
    const r = spend(at(0), "mine", T0 + FULL_MS);
    expect(r).toEqual({ ok: true, next: { value: max - cost.mine, updatedAtMs: T0 + FULL_MS } });
  });
});

describe("settleStamina — บันทึกค่า ณ ตอนนี้ (จุดเปลี่ยน หิว↔ไม่หิว ของ B5)", () => {
  it("ฟื้นถึงตอนนี้แล้วตั้ง updatedAt = now", () => {
    expect(settleStamina(at(10), T0 + H)).toEqual({ value: 10 + regen, updatedAtMs: T0 + H });
  });

  it("ช่วงที่ถูกบล็อกไม่ถูกนับย้อนหลัง: settle ตอนเริ่มบล็อก/จบบล็อกแล้ว ฟื้นเฉพาะช่วงที่ไม่บล็อก", () => {
    // ฟื้นปกติ 1 ชม. → หิวหมด 5 ชม. (หยุดฟื้น) → กลับมาฟื้นต่ออีก 1 ชม.
    const a = settleStamina(at(0), T0 + H); // เริ่มบล็อก
    const b = settleStamina(a, T0 + 6 * H, { regenBlocked: true }); // จบบล็อก — ไม่ฟื้น
    expect(b).toEqual({ value: regen, updatedAtMs: T0 + 6 * H });
    expect(staminaNow(b, T0 + 7 * H)).toBe(2 * regen);
  });

  it("เวลาถอยหลัง: ค่าเดิม updatedAt ไม่ถอย", () => {
    expect(settleStamina(at(40), T0 - H)).toEqual({ value: 40, updatedAtMs: T0 });
  });
});

describe("staminaSpentInWindow — นับ Stamina ที่ใช้ย้อนหลัง (เกณฑ์ Q4 · #132)", () => {
  const W = 24 * H;
  const rec = (action: StaminaAction, ago: number, amount = cost[action]): StaminaSpendRecord => ({ action, amount, atMs: T0 - ago });

  it("ไม่มีประวัติ = 0", () => {
    expect(staminaSpentInWindow([], T0, W)).toBe(0);
  });

  it("รวมจำนวนที่ใช้จริงของทุกครั้งในหน้าต่าง", () => {
    const list = [rec("till", H), rec("water", 2 * H), rec("stealCast", 23 * H)];
    expect(staminaSpentInWindow(list, T0, W)).toBe(cost.till + cost.water + cost.stealCast);
  });

  it("ขอบหน้าต่าง: อายุ 24 ชม.พอดีไม่นับ · เกินไม่นับ · ล่าสุด (ตอนนี้พอดี) นับ", () => {
    expect(staminaSpentInWindow([rec("till", W)], T0, W)).toBe(0);
    expect(staminaSpentInWindow([rec("till", W - 1)], T0, W)).toBe(cost.till);
    expect(staminaSpentInWindow([rec("till", W + 1)], T0, W)).toBe(0);
    expect(staminaSpentInWindow([rec("till", 0)], T0, W)).toBe(cost.till);
  });

  it("บันทึกที่เวลาอยู่ในอนาคต (นาฬิกาเพี้ยน) ไม่นับ", () => {
    expect(staminaSpentInWindow([{ action: "till", amount: 2, atMs: T0 + 1 }], T0, W)).toBe(0);
  });

  it("กรองเฉพาะ Action ที่ต้องการได้ (ใครนับอะไรเป็น 'ทำงานจริง' = ตัดสินที่ผู้เรียก)", () => {
    const list = [rec("till", H), rec("water", H), rec("stealCast", H), rec("swat", H)];
    expect(staminaSpentInWindow(list, T0, W, ["till", "water"])).toBe(cost.till + cost.water);
    expect(staminaSpentInWindow(list, T0, W, [])).toBe(0);
    expect(staminaSpentInWindow(list, T0, W)).toBe(cost.till + cost.water + cost.stealCast + cost.swat);
  });

  it("แปลงเริ่มต้น 16 ช่อง พรวน+รด = ผ่านเกณฑ์ minStaminaLast24h ในวันแรก", () => {
    const list = Array.from({ length: 16 }, (_, i) => [rec("till", i * 1000), rec("water", i * 1000)]).flat();
    expect(staminaSpentInWindow(list, T0, W)).toBeGreaterThanOrEqual(BALANCE.antiAlt.minStaminaLast24h);
  });
});
