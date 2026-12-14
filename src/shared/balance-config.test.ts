import { describe, expect, it } from "vitest";
import { BALANCE } from "./balance-config.js";

// เทสความสอดคล้องระหว่างมติ — ไม่ได้ล็อกตัวเลข แต่จับกรณีแก้ค่าหนึ่งแล้วลืมแก้อีกค่าที่ผูกกัน (docs/core/14)
describe("BALANCE ความสอดคล้องของเวลา", () => {
  it("1 วันเกม = กลางวัน + กลางคืน", () => {
    expect(BALANCE.daylightRealMinutes + BALANCE.nightRealMinutes).toBe(BALANCE.gameDayRealMinutes);
  });

  it("1 เดือนเกม = 1 วันจริง (24 ชม.)", () => {
    expect(BALANCE.calendar.monthDays * BALANCE.gameDayRealMinutes).toBe(24 * 60);
  });

  it("1 ฤดู = monthsPerSeason × monthDays และ 12 เดือน = 4 ฤดู", () => {
    expect(BALANCE.calendar.monthsPerSeason * BALANCE.calendar.monthDays).toBe(BALANCE.seasonDays);
    expect(BALANCE.calendar.monthsPerYear / BALANCE.calendar.monthsPerSeason).toBe(4);
  });

  it("รอบ Shipping Bin หาร 24 ชม. ลงตัว และเวลาตัดรอบอยู่ใน 0–23", () => {
    expect(24 % BALANCE.shippingBinCutoffHours).toBe(0);
    expect(BALANCE.worldCutoff.hourLocal).toBeGreaterThanOrEqual(0);
    expect(BALANCE.worldCutoff.hourLocal).toBeLessThan(24);
  });
});

describe("BALANCE คุณภาพ & ปุ๋ย", () => {
  it("ตัวคูณราคา 5 ดาว เริ่มที่ 1 และเพิ่มขึ้นเรื่อยๆ", () => {
    const m = BALANCE.crops.starPriceMultiplier;
    expect(m).toHaveLength(5);
    expect(m[0]).toBe(1);
    for (let i = 1; i < m.length; i++) expect(m[i]).toBeGreaterThan(m[i - 1]);
  });

  it("โอกาส 3★ ขึ้นไปของทุกสูตรไม่เกินเพดานปุ๋ย", () => {
    const cap = BALANCE.crops.fertilizer.highStarChanceCap;
    const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
    expect(sum(BALANCE.crops.qualityChanceWatered)).toBeLessThanOrEqual(cap);
    expect(sum(BALANCE.crops.fertilizer.manure.chanceWatered)).toBeLessThanOrEqual(cap);
    expect(sum(BALANCE.crops.fertilizer.fishEmulsion.chanceWatered)).toBeLessThanOrEqual(cap);
  });

  // มติ #121 ข้อ ก: โบนัสทักษะเต็มดึงจาก 1★ ก่อน · ถ้า ≥3★ เต็มเพดาน ส่วน 5★ ดึงจาก 3★ — ตรวจว่าทุกตารางยังเป็นความน่าจะเป็นที่ถูกต้อง
  it("โบนัสทักษะเต็มซ้อนทุกตารางได้ โดย 1★ ไม่ติดลบ และ ≥3★ ไม่เกินเพดาน", () => {
    const cap = BALANCE.crops.fertilizer.highStarChanceCap;
    const { star2, star5 } = BALANCE.crops.skillStarBonusAtMax;
    const tables = [
      BALANCE.crops.qualityChanceWatered,
      BALANCE.crops.fertilizer.manure.chanceWatered,
      BALANCE.crops.fertilizer.fishEmulsion.chanceWatered,
    ].map((t): { star3: number; star4: number; star5: number } => ({ star5: 0, ...t }));
    for (const t of tables) {
      const high = t.star3 + t.star4 + t.star5;
      const room = Math.max(0, cap - high); // 5★ ที่ยังบวกได้โดยไม่เกินเพดาน
      const fromStar1 = Math.min(star5, room);
      const fromStar3 = star5 - fromStar1;
      const star1 = 1 - high - star2 - fromStar1;
      expect(star1).toBeGreaterThanOrEqual(0);
      expect(t.star3 - fromStar3).toBeGreaterThanOrEqual(0);
      expect(high + fromStar1).toBeLessThanOrEqual(cap + 1e-9);
    }
  });

  it("ปุ๋ยปลา + ทักษะเต็ม เฉลี่ยราคา ≈ 1.388 ตามข้อเสนอ #145 (ตัวเลือก ข)", () => {
    const m = BALANCE.crops.starPriceMultiplier;
    const { star2, star5 } = BALANCE.crops.skillStarBonusAtMax;
    const f = BALANCE.crops.fertilizer.fishEmulsion.chanceWatered; // เต็มเพดานพอดี → 5★ ดึงจาก 3★
    const dist = [1 - f.star3 - f.star4 - f.star5 - star2, star2, f.star3 - star5, f.star4, f.star5 + star5];
    const avg = dist.reduce((a, p, i) => a + p * m[i], 0);
    expect(avg).toBeCloseTo(1.388, 3);
  });
});

describe("BALANCE ตลาด NPC (มติ #121 ข้อ ก)", () => {
  const k = (price: number) => Math.round(BALANCE.market.depthGold.cropAndLivestock / price);
  it("K = D ÷ ราคาฐาน ได้ตามตารางในข้อเสนอ (S1–S4 = 30/150/120/600)", () => {
    expect([k(30), k(150), k(120), k(600)]).toEqual([3333, 667, 833, 167]);
  });
  it("ของต้นทุน 0 (ป่า/ปลา) ตลาดตื้นกว่าพืช · แปรรูปอยู่ระหว่างกลาง", () => {
    const d = BALANCE.market.depthGold;
    expect(d.wildAndFish).toBeLessThan(d.processed);
    expect(d.processed).toBeLessThan(d.cropAndLivestock);
  });
});

// balance-and-exploit-check รอบ 2 (#121 ข้อ ก) — คำนวณจากค่าใน config จริง ไม่ลอกตัวเลขจากเอกสาร
type StarDist = [number, number, number, number, number]; // index 0 = 1★ … 4 = 5★
const baseDist = (c: { star3?: number; star4?: number; star5?: number }): StarDist => [
  1 - (c.star3 ?? 0) - (c.star4 ?? 0) - (c.star5 ?? 0), 0, c.star3 ?? 0, c.star4 ?? 0, c.star5 ?? 0,
];
/** กติกาซ้อนกัน: 2★ ดึงจาก 1★ · 5★ ดึงจาก 1★ ก่อน ถ้า ≥3★ ชนเพดาน ดึงส่วนที่เกินจาก 3★ · level = เลเวล ÷ สูงสุด */
function applySkill(dist: StarDist, level = 1): StarDist {
  const { star2, star5 } = BALANCE.crops.skillStarBonusAtMax;
  const cap = BALANCE.crops.fertilizer.highStarChanceCap;
  const d: StarDist = [...dist];
  d[0] -= star2 * level;
  d[1] += star2 * level;
  const room = Math.max(0, cap - (d[2] + d[3] + d[4]));
  const fromOne = Math.min(star5 * level, room, d[0]);
  const fromThree = star5 * level - fromOne;
  d[0] -= fromOne;
  d[2] -= fromThree;
  d[4] += star5 * level;
  return d;
}
const pct = (d: StarDist) => d.map((p) => Math.round(p * 100));
const meanStar = (d: StarDist) => d.reduce((a, p, i) => a + p * BALANCE.crops.starPriceMultiplier[i], 0);

describe("BALANCE ตรวจซ้ำบาลานซ์ #121 ข้อ ก (balance-and-exploit-check)", () => {
  const c = BALANCE.crops;
  const watered = baseDist(c.qualityChanceWatered);
  const manure = baseDist(c.fertilizer.manure.chanceWatered);
  const fish = baseDist(c.fertilizer.fishEmulsion.chanceWatered);

  it("การกระจายดาวที่ทักษะเต็มตรงตัวอย่างในข้อเสนอ: 51/10/25/10/4 · 31/10/37/18/4 · 15/10/36/25/14", () => {
    expect(pct(applySkill(watered))).toEqual([51, 10, 25, 10, 4]);
    expect(pct(applySkill(manure))).toEqual([31, 10, 37, 18, 4]);
    expect(pct(applySkill(fish))).toEqual([15, 10, 36, 25, 14]); // ปุ๋ยปลาเต็มเพดาน 75% → 5★ ดึงจาก 3★
  });

  it("ทุกสูตรรวม 100% ไม่ติดลบ และ ≥3★ ไม่เกินเพดาน (ทั้งทักษะเต็ม/ครึ่ง/ศูนย์)", () => {
    for (const base of [watered, manure, fish]) {
      for (const lv of [0, 0.5, 1]) {
        const d = applySkill(base, lv);
        expect(d.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
        for (const p of d) expect(p).toBeGreaterThanOrEqual(-1e-12);
        expect(d[2] + d[3] + d[4]).toBeLessThanOrEqual(c.fertilizer.highStarChanceCap + 1e-12);
      }
    }
    expect(applySkill(watered, 0)).toEqual(watered);
    expect(pct(applySkill(watered, 0.5))).toEqual([58, 5, 25, 10, 2]);
  });

  it("ราคาเฉลี่ยต่อผลเพิ่มจากทักษะไม่เกิน ~5% และปุ๋ยปลา+ทักษะเต็มไม่เกิน 1.40 · 5★ ต้องเก็บเฉลี่ย 6–8 ผลต่อ 1 ผล", () => {
    expect(meanStar(applySkill(watered)) / meanStar(watered) - 1).toBeLessThan(0.055);
    expect(meanStar(applySkill(manure))).toBeCloseTo(1.256, 3);
    expect(meanStar(applySkill(fish))).toBeLessThan(1.4);
    const oneIn = 1 / applySkill(fish)[4];
    expect(oneIn).toBeGreaterThan(6);
    expect(oneIn).toBeLessThan(8);
  });

  it("ตลาด: 4 คน × 6,000g/วัน ได้ราคาเฉลี่ยจริงสภาวะนิ่ง ≥ 90% และ 4 × 12,000g ≥ 80% (เกณฑ์ออกแบบ ไม่ล็อกค่า D — จูนหลัง playtest ได้ตราบที่ยังผ่านเกณฑ์)", () => {
    const m = BALANCE.market;
    const r = Math.exp(-m.recoveryLambdaPerRealHour * 24);
    const steady = (goldPerDay: number) => {
      const dS = (goldPerDay / m.depthGold.cropAndLivestock) * m.slippageAlpha;
      const s0 = (r * dS) / (1 - r);
      return m.priceFloor.cropAndLivestock + (1 - m.priceFloor.cropAndLivestock) * Math.exp(-s0) * ((1 - Math.exp(-dS)) / dS);
    };
    expect(steady(4 * 6000)).toBeGreaterThanOrEqual(0.9);
    expect(steady(4 * 12_000)).toBeGreaterThanOrEqual(0.8);
  });
});

describe("BALANCE Stamina & บิล", () => {
  it("Stamina ฟื้นเต็มภายในคืนเดียว (≤ 8 ชม.)", () => {
    expect(BALANCE.stamina.max / BALANCE.stamina.regenPerRealHour).toBeLessThanOrEqual(8);
  });

  it("พรวน+รดแปลงเริ่มต้น 16 ช่องผ่านเกณฑ์กัน Alt ในวันแรก", () => {
    const firstDay = 16 * (BALANCE.stamina.cost.till + BALANCE.stamina.cost.water);
    expect(firstDay).toBeGreaterThanOrEqual(BALANCE.antiAlt.minStaminaLast24h);
  });

  it("ค่าปรับเริ่มหลังผ่อนผันหมด", () => {
    const graceDays = BALANCE.absentPlayer.graceRealHours / BALANCE.billingCycleHours;
    expect(BALANCE.absentPlayer.lateFeePerDay[0].fromDay).toBe(graceDays + 1);
  });
});

// ค่าที่เคาะแล้วใน PR #117 (มติ 2026-12-11) ย้ายเข้า config ตาม issue #121 ข้อ ข
describe("BALANCE.land ที่ดิน 6 ระดับ (มติ 2026-12-14)", () => {
  it("ส่วนทั้ง 6 ปูเต็มผืน 24×18 พอดี ไม่ซ้อน ไม่เหลือช่องว่าง · ราคาแพงขึ้นทุกระดับ", () => {
    const { fullTiles: [w, h], levels } = BALANCE.land;
    expect(levels).toHaveLength(6);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
      expect(levels.filter((l) => x >= l.x && x < l.x + l.w && y >= l.depth && y < l.depth + l.h)).toHaveLength(1);
    expect(levels.map((l) => l.price)).toEqual([0, 3000, 7000, 15000, 30000, 60000]);
  });
});

describe("BALANCE ค่ามติ 2026-12-11 (issue #121 ข้อ ข)", () => {
  it("ผ่อนผันหว่าน → รดน้ำครั้งแรก = 5 นาที", () => {
    expect(BALANCE.crops.firstWaterGraceRealMinutes).toBe(5);
  });

  it("ตัวคูณความสด สด 1.0 / ลดดาว 0.5 / เน่า 0 และเรียงจากมากไปน้อย", () => {
    const m = BALANCE.spoilage.freshnessValueMultiplier;
    expect(m).toEqual({ fresh: 1, downgraded: 0.5, rotten: 0 });
    expect(m.fresh).toBeGreaterThan(m.downgraded);
    expect(m.downgraded).toBeGreaterThan(m.rotten);
  });

  it("ของที่ไม่ใช่ผักกองละ 30 เท่าผัก · เครื่องมือกองไม่ได้ (1 ชิ้น/ช่อง)", () => {
    const b = BALANCE.storage.backpack;
    expect(b.nonCropStackSize).toBe(30);
    expect(b.nonCropStackSize).toBe(b.stackSize);
    expect(b.toolStackSize).toBe(1);
  });
});
