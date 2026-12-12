import { describe, expect, it } from "vitest";
import { BALANCE } from "./balance-config.js";
import { rollHarvest, sellPrice, starChances, type Star } from "./crop-harvest.js";
import type { CropSlot } from "./items.js";

const SLOTS: CropSlot[] = ["fast", "medium", "regrow", "long"];
const STARS: Star[] = [1, 2, 3, 4, 5];
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** rng ที่ส่งค่าตามลำดับ — เรียกเกินที่คาดจะพัง (จับการสุ่มเกิน/ผิดลำดับ) */
function seq(...values: number[]) {
  let i = 0;
  const rng = () => {
    if (i >= values.length) throw new Error(`rng ถูกเรียกครั้งที่ ${i + 1} แต่เตรียมไว้ ${values.length} ค่า`);
    return values[i++]!;
  };
  return Object.assign(rng, { used: () => i });
}

/** PRNG แบบ seed ได้ (mulberry32) — ให้เทสสถิติได้ผลเท่าเดิมทุกครั้ง */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("sellPrice — ครบ 4 ช่อง × 5 ดาว × 2 ฤดู (ปกติ/หนาว)", () => {
  // คำนวณด้วยเลขเต็ม (เปอร์เซ็นต์) เพื่อไม่ให้เทสพังเพราะทศนิยมลอยตัว: ตัวคูณดาว ×100 · หนาว ×0.8 = ×80/100 · ปัดลงครั้งเดียวตอนท้าย
  const starPct = [100, 115, 130, 150, 200];
  for (const slot of SLOTS) {
    for (const star of STARS) {
      const base = BALANCE.crops.slots[slot].sellPrice;
      it(`${slot} ${star}★ — ปกติ`, () => {
        expect(sellPrice(slot, star, "spring")).toBe(Math.floor((base * starPct[star - 1]!) / 100));
        expect(sellPrice(slot, star, "summer")).toBe(sellPrice(slot, star, "autumn"));
        expect(sellPrice(slot, star, "summer")).toBe(sellPrice(slot, star, "spring"));
      });
      it(`${slot} ${star}★ — ฤดูหนาว ×0.8`, () => {
        expect(sellPrice(slot, star, "winter")).toBe(Math.floor((base * starPct[star - 1]! * 80) / 10_000));
      });
    }
  }

  it("ตัวอย่างค่าจริง (กันสูตรเพี้ยนทั้งชุดพร้อมกัน): ปัดลง ไม่ใช่ปัดเศษ", () => {
    expect(sellPrice("fast", 1, "spring")).toBe(30);
    expect(sellPrice("fast", 2, "spring")).toBe(34); // 34.5 → 34
    expect(sellPrice("fast", 3, "spring")).toBe(39);
    expect(sellPrice("fast", 4, "spring")).toBe(45);
    expect(sellPrice("fast", 5, "spring")).toBe(60);
    expect(sellPrice("fast", 2, "winter")).toBe(27); // 27.6 → 27
    expect(sellPrice("medium", 2, "spring")).toBe(172); // 172.5 → 172
    expect(sellPrice("long", 5, "winter")).toBe(960);
  });

  it("ค่าที่เสี่ยงทศนิยมลอยตัวได้ผลตรง (120 × 1.15 = 138 พอดี ต้องไม่ได้ 137)", () => {
    expect(sellPrice("regrow", 2, "spring")).toBe(138);
    expect(sellPrice("regrow", 3, "spring")).toBe(156);
    expect(sellPrice("regrow", 2, "winter")).toBe(110); // 110.4 → 110
  });

  it("ดาวสูงกว่า ราคาไม่ต่ำกว่า (ทุกช่อง ทุกฤดู)", () => {
    for (const slot of SLOTS) for (const season of ["spring", "winter"] as const) {
      for (let s = 2; s <= 5; s++) expect(sellPrice(slot, s as Star, season)).toBeGreaterThanOrEqual(sellPrice(slot, (s - 1) as Star, season));
    }
  });
});

describe("starChances — โอกาสดาวต่อต้น (ตาม BALANCE)", () => {
  const close = (got: Record<Star, number>, want: number[]) => STARS.forEach((s, i) => expect(got[s]).toBeCloseTo(want[i]!, 9));

  it("รดไม่ครบ = 1★ 100% (ปุ๋ย/ทักษะไม่มีผล)", () => {
    for (const f of ["none", "compost", "manure", "fishEmulsion"] as const) {
      close(starChances(false, f, 1), [1, 0, 0, 0, 0]);
    }
  });

  it("รดครบ ไม่มีปุ๋ย ทักษะ 0 = 4★ 10% · 3★ 25% · ที่เหลือ 1★ (ไม่มี 2★/5★)", () => {
    close(starChances(true, "none", 0), [0.65, 0, 0.25, 0.1, 0]);
  });

  it("ปุ๋ยหมักไม่เปลี่ยนดาว", () => {
    close(starChances(true, "compost", 0), [0.65, 0, 0.25, 0.1, 0]);
  });

  it("ปุ๋ยคอก/ปุ๋ยปลา แทนค่ารดน้ำปกติ", () => {
    close(starChances(true, "manure", 0), [0.45, 0, 0.37, 0.18, 0]);
    close(starChances(true, "fishEmulsion", 0), [0.25, 0, 0.4, 0.25, 0.1]);
  });

  it("ทักษะเต็ม (มติ #121): 2★ +10 จุด · 5★ +4 จุด ดึงจาก 1★ ก่อน → 51/10/25/10/4", () => {
    close(starChances(true, "none", 1), [0.51, 0.1, 0.25, 0.1, 0.04]);
  });

  it("ทักษะเต็ม + ปุ๋ยคอก → 31/10/37/18/4", () => {
    close(starChances(true, "manure", 1), [0.31, 0.1, 0.37, 0.18, 0.04]);
  });

  it("ทักษะเต็ม + ปุ๋ยปลา ชนเพดาน 75% → 5★ ดึงจาก 3★: 15/10/36/25/14", () => {
    const c = starChances(true, "fishEmulsion", 1);
    close(c, [0.15, 0.1, 0.36, 0.25, 0.14]);
    expect(c[3] + c[4] + c[5]).toBeCloseTo(BALANCE.crops.fertilizer.highStarChanceCap, 9);
  });

  it("ทักษะยังไม่เต็ม = ตามสัดส่วน (ครึ่งทาง → 2★ +5 · 5★ +2)", () => {
    close(starChances(true, "none", 0.5), [0.58, 0.05, 0.25, 0.1, 0.02]);
  });

  it("ปุ๋ยปลา + ทักษะครึ่งทาง: เพดานเต็มอยู่แล้ว 5★ ที่เพิ่มมาจาก 3★ ทั้งหมด", () => {
    close(starChances(true, "fishEmulsion", 0.5), [0.2, 0.05, 0.38, 0.25, 0.12]);
  });

  it("ผลรวมโอกาส = 1 · ไม่ติดลบ · ดาว ≥3★ ไม่เกินเพดาน (ทุกปุ๋ย × ทักษะ 0..1)", () => {
    const cap = BALANCE.crops.fertilizer.highStarChanceCap;
    for (const f of ["none", "compost", "manure", "fishEmulsion"] as const) {
      for (let k = 0; k <= 10; k++) {
        const c = starChances(true, f, k / 10);
        expect(sum(STARS.map((s) => c[s]))).toBeCloseTo(1, 9);
        for (const s of STARS) expect(c[s]).toBeGreaterThanOrEqual(0);
        expect(c[3] + c[4] + c[5]).toBeLessThanOrEqual(cap + 1e-9);
      }
    }
  });

  it("ค่าเฉลี่ยราคา: รดครบ+ทักษะเต็ม ≈ ×1.180 · ปุ๋ยปลา+ทักษะเต็ม ≈ ×1.388 (ตรงมติ #121)", () => {
    const avg = (c: Record<Star, number>) => sum(STARS.map((s) => c[s] * BALANCE.crops.starPriceMultiplier[s - 1]!));
    expect(avg(starChances(true, "none", 0))).toBeCloseTo(1.125, 3);
    expect(avg(starChances(true, "none", 1))).toBeCloseTo(1.18, 3);
    expect(avg(starChances(true, "fishEmulsion", 1))).toBeCloseTo(1.388, 3);
  });

  it("ค่าทักษะนอกช่วง 0..1 / NaN ถูกจำกัดช่วง ไม่ทำให้โอกาสพัง", () => {
    close(starChances(true, "none", -3), [0.65, 0, 0.25, 0.1, 0]);
    close(starChances(true, "none", 7), [0.51, 0.1, 0.25, 0.1, 0.04]);
    close(starChances(true, "none", Number.NaN), [0.65, 0, 0.25, 0.1, 0]);
  });
});

describe("rollHarvest — จำนวนผล", () => {
  it("รดไม่ครบ ไม่มีโบนัส: 1 ผล 1★ · สุ่มแค่ 1 ครั้ง (โอกาสได้เพิ่ม)", () => {
    const rng = seq(0.5);
    expect(rollHarvest("fast", false, "none", 0, rng)).toEqual({ stars: [1] });
    expect(rng.used()).toBe(1);
  });

  it("ได้เพิ่ม 1 ผลเมื่อ rng < extraYieldChance (ขอบ: 0 ได้ · 0.0999 ได้ · 0.1 ไม่ได้ · 0.999 ไม่ได้)", () => {
    expect(rollHarvest("medium", false, "none", 0, seq(0)).stars).toHaveLength(2);
    expect(rollHarvest("medium", false, "none", 0, seq(BALANCE.crops.extraYieldChance - 1e-9)).stars).toHaveLength(2);
    expect(rollHarvest("medium", false, "none", 0, seq(BALANCE.crops.extraYieldChance)).stars).toHaveLength(1);
    expect(rollHarvest("medium", false, "none", 0, seq(0.999)).stars).toHaveLength(1);
  });

  it("พืชเก็บซ้ำ (regrow): ได้ yieldPerHarvest ผลเสมอ · ไม่มีโอกาสได้เพิ่ม · ไม่สุ่มอะไรเลยถ้ารดไม่ครบ", () => {
    const rng = seq();
    expect(rollHarvest("regrow", false, "none", 0, rng)).toEqual({ stars: [1, 1, 1] });
    expect(rng.used()).toBe(0);
    expect(rollHarvest("regrow", false, "manure", 1, seq()).stars).toHaveLength(BALANCE.crops.slots.regrow.yieldPerHarvest);
  });

  it("ค่าเฉลี่ยจำนวนผลของพืชเก็บครั้งเดียว ≈ 1 + extraYieldChance (rng seed คงที่)", () => {
    const rng = seeded(52);
    const n = 20_000;
    let total = 0;
    for (let i = 0; i < n; i++) total += rollHarvest("fast", false, "none", 0, rng).stars.length;
    expect(total / n).toBeGreaterThan(1.09);
    expect(total / n).toBeLessThan(1.11);
  });

  it("ผลลัพธ์ทุกครั้ง: ดาวเป็น 1..5 และจำนวน 1 ถึง 2 (ครั้งเดียว) / 3 (regrow)", () => {
    const rng = seeded(7);
    for (let i = 0; i < 500; i++) {
      for (const slot of SLOTS) {
        const { stars } = rollHarvest(slot, true, "fishEmulsion", 1, rng);
        if (slot === "regrow") expect(stars).toHaveLength(3);
        else expect([1, 2]).toContain(stars.length);
        for (const s of stars) expect(STARS).toContain(s);
      }
    }
  });
});

describe("rollHarvest — ดาวทีละผล (ดาวพื้นฐานของต้น + โอกาสเท่าดาวพื้นฐาน)", () => {
  // ลำดับ rng (ครั้งเดียว): [โอกาสได้เพิ่ม] → [ดาวพื้นฐาน] → ต่อผล: [ตรงดาวพื้นฐานไหม] (+ [สุ่มดาวอิสระ] ถ้าไม่ตรง)
  // ตัวเลข rng ต่ำ = โชคดี (สุ่มดาวไล่จาก 5★ ลงมา)
  const NO_EXTRA = 0.5;

  it("ผลที่ตรงดาวพื้นฐาน (rng < fruitMatchBaseStarChance) ได้ดาวเท่าดาวพื้นฐาน ไม่สุ่มดาวซ้ำ", () => {
    const rng = seq(NO_EXTRA, 0, 0.1); // ดาวพื้นฐาน rng 0 → 4★ (ปุ๋ยไม่มี/ทักษะ 0) · ผลตรงที่ 0.1
    expect(rollHarvest("fast", true, "none", 0, rng)).toEqual({ stars: [4] });
    expect(rng.used()).toBe(3);
  });

  it("ผลที่ไม่ตรง สุ่มดาวอิสระตามตาราง (rng 0.99 → 1★) · ขอบ matchChance: 0.2499 ตรง · 0.25 ไม่ตรง", () => {
    const m = BALANCE.crops.fruitMatchBaseStarChance;
    expect(rollHarvest("fast", true, "none", 0, seq(NO_EXTRA, 0, m - 1e-9)).stars).toEqual([4]);
    const rng = seq(NO_EXTRA, 0, m, 0.99);
    expect(rollHarvest("fast", true, "none", 0, rng).stars).toEqual([1]);
    expect(rng.used()).toBe(4);
  });

  it("ขอบ rng 0 ทั้งหมด: ได้ผลเพิ่ม + ดาวสูงสุดที่มีโอกาส (ปุ๋ยปลา+ทักษะเต็ม → 5★ ทั้ง 2 ผล)", () => {
    const rng = seq(0, 0, 0, 0);
    expect(rollHarvest("fast", true, "fishEmulsion", 1, rng)).toEqual({ stars: [5, 5] });
    expect(rng.used()).toBe(4);
  });

  it("ขอบ rng 0 ทั้งหมด แต่ไม่มีโบนัส: ไม่มี 5★ เพราะ 5★ โอกาส 0 (ได้ 4★)", () => {
    expect(rollHarvest("fast", true, "none", 0, seq(0, 0, 0, 0)).stars).toEqual([4, 4]);
  });

  it("ขอบ rng 0.999 ทั้งหมด: ไม่ได้ผลเพิ่ม · ดาวต่ำสุด 1★ แม้มีปุ๋ยปลา+ทักษะเต็ม (ที่เหลือ 15%)", () => {
    const rng = seq(0.999, 0.999, 0.999, 0.999);
    expect(rollHarvest("fast", true, "fishEmulsion", 1, rng)).toEqual({ stars: [1] });
    expect(rng.used()).toBe(4); // extra, base, match, roll
  });

  it("rng ใกล้ 1 มาก (0.999999) ไม่ตกขอบ → 1★", () => {
    expect(rollHarvest("fast", true, "none", 1, seq(0.999999, 0.999999, 0.999999, 0.999999)).stars).toEqual([1]);
  });

  it("พืชเก็บซ้ำ: สุ่มดาวพื้นฐาน 1 ครั้ง แล้วต่อ 3 ผล ผลละ 1–2 ครั้ง · ไม่มีโอกาสได้เพิ่ม", () => {
    // base 0 → 4★ · ผล 1 ตรง (0.1) · ผล 2 ไม่ตรง (0.9) + สุ่ม 0.99 → 1★ · ผล 3 ตรง (0)
    const rng = seq(0, 0.1, 0.9, 0.99, 0);
    expect(rollHarvest("regrow", true, "none", 0, rng).stars).toEqual([4, 1, 4]);
    expect(rng.used()).toBe(5);
  });

  it("2★ จากทักษะ: base rng 0.45 → ทักษะเต็ม = 2★ · ทักษะ 0 = 1★ (เทียบกัน)", () => {
    // ตารางไล่จาก 5★: 5★ .04 · 4★ .10 → .14 · 3★ .25 → .39 · 2★ .10 → .49 · ที่เหลือ 1★
    expect(rollHarvest("fast", true, "none", 1, seq(NO_EXTRA, 0.45, 0)).stars).toEqual([2]);
    expect(rollHarvest("fast", true, "none", 0, seq(NO_EXTRA, 0.45, 0)).stars).toEqual([1]);
  });

  it("2★ จากทักษะ: ผลที่ไม่ตรงดาวพื้นฐานก็สุ่มได้ 2★ · ขอบแถบ 2★ (0.39–0.49): ใต้แถบ = 3★ · ในแถบ = 2★ · เหนือแถบ = 1★", () => {
    expect(rollHarvest("fast", true, "none", 1, seq(NO_EXTRA, 0.99, 0.9, 0.45)).stars).toEqual([2]);
    expect(rollHarvest("fast", true, "none", 1, seq(NO_EXTRA, 0.99, 0.9, 0.385)).stars).toEqual([3]);
    expect(rollHarvest("fast", true, "none", 1, seq(NO_EXTRA, 0.99, 0.9, 0.395)).stars).toEqual([2]);
    expect(rollHarvest("fast", true, "none", 1, seq(NO_EXTRA, 0.99, 0.9, 0.485)).stars).toEqual([2]);
    expect(rollHarvest("fast", true, "none", 1, seq(NO_EXTRA, 0.99, 0.9, 0.495)).stars).toEqual([1]);
  });

  it("5★ จากทักษะ: base rng 0.03 → ทักษะเต็ม 5★ · ทักษะ 0 = 4★", () => {
    expect(rollHarvest("fast", true, "none", 1, seq(NO_EXTRA, 0.03, 0)).stars).toEqual([5]);
    expect(rollHarvest("fast", true, "none", 0, seq(NO_EXTRA, 0.03, 0)).stars).toEqual([4]);
  });

  it("รดไม่ครบ: ทักษะเต็ม + ปุ๋ยปลาก็ยังได้ 1★ ทุกผล และไม่สุ่มดาว", () => {
    const rng = seq(0);
    expect(rollHarvest("fast", false, "fishEmulsion", 1, rng).stars).toEqual([1, 1]);
    expect(rng.used()).toBe(1);
  });

  it("ปุ๋ยหมัก = ไม่ใส่ปุ๋ย (ผลเท่ากันเมื่อ rng เท่ากัน)", () => {
    for (const r of [0, 0.05, 0.2, 0.3, 0.5, 0.9]) {
      expect(rollHarvest("fast", true, "compost", 1, seq(0.5, r, 0.9, r))).toEqual(rollHarvest("fast", true, "none", 1, seq(0.5, r, 0.9, r)));
    }
  });

  it("deterministic: rng ชุดเดียวกัน ได้ผลเดิมทุกครั้ง", () => {
    const run = () => rollHarvest("regrow", true, "manure", 0.6, seeded(2026));
    expect(run()).toEqual(run());
  });
});

describe("rollHarvest — สถิติ (seed คงที่): ค่าแจกแจงดาวต่อผลเท่าตารางเดิม ไม่ถูกบิดจากการสุ่มทีละผล", () => {
  const N = 60_000;
  function dist(fertilizer: "none" | "manure" | "fishEmulsion", skill: number, seed: number) {
    const rng = seeded(seed);
    const count: Record<Star, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let fruits = 0;
    for (let i = 0; i < N; i++) {
      for (const s of rollHarvest("regrow", true, fertilizer, skill, rng).stars) { count[s]++; fruits++; }
    }
    return STARS.map((s) => count[s] / fruits);
  }
  const cases: ["none" | "manure" | "fishEmulsion", number][] = [["none", 0], ["none", 1], ["manure", 1], ["fishEmulsion", 1], ["fishEmulsion", 0.5]];
  for (const [f, k] of cases) {
    it(`ปุ๋ย ${f} · ทักษะ ${k}`, () => {
      const want = starChances(true, f, k);
      const got = dist(f, k, 100 + Math.round(k * 10));
      STARS.forEach((s, i) => expect(Math.abs(got[i]! - want[s])).toBeLessThan(0.012));
    });
  }

  it("ทักษะ 0 ไม่เคยได้ 2★/5★ (ปุ๋ยคอก)", () => {
    const got = dist("manure", 0, 9);
    expect(got[1]).toBe(0);
    expect(got[4]).toBe(0);
  });
});
