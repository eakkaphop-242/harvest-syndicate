import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { BALANCE } from "../../../shared/balance-config.js";
import { recover, sellQuote } from "../../../shared/market.js";
import { createScheduler } from "../../core/scheduler.js";
import { absenceSummary } from "../../db/events.js";
import { withTx } from "../../db/tx.js";
import { changeCash } from "../../db/ledger.js";
import { createMemoryDb } from "../../db/memory-db.js";
import { bills, economyLedger, inventoryItems, jobRuns, marketItems, players, theftEvents } from "../../db/schema/index.js";
import type { Database } from "../../db/types.js";
import { BIN_PERIOD_MS, GAME_DAY_MS, REAL_DAY_MS } from "../world/clock.js";
import { billingJob, issueBill, pendingBillingRules, runBilling, siloValue, type BillingRules } from "./billing.js";
import { cutShippingBin, shippingBinJob } from "./shipping-bin.js";

const EPOCH = Date.parse("2026-12-10T21:00:00Z"); // 04:00 ไทย
const H = 3_600_000;
let db: Database;
let close: () => Promise<void>;
let pid: number;

beforeAll(async () => ({ db, close } = await createMemoryDb()), 30_000);
afterAll(() => close());
beforeEach(async () => {
  await db.delete(marketItems);
  await db.delete(players);
  await db.delete(jobRuns);
  [{ id: pid }] = await db.insert(players).values({ name: "p" }).returning({ id: players.id });
});

const cash = async () => (await db.select().from(players).where(eq(players.id, pid)))[0]!.cash;
const put = (o: Partial<typeof inventoryItems.$inferInsert> & { itemId: string; qty: number; movedAt: Date }) =>
  db.insert(inventoryItems).values({ playerId: pid, container: "shippingBin", ...o });
const grant = (n: number) => withTx(db, (tx) => changeCash(tx, { playerId: pid, delta: n, reason: "test.grant" }));
const spring = () => "spring" as const;

describe("Shipping Bin", () => {
  const cutoff = new Date(EPOCH + BIN_PERIOD_MS); // 10:00 ไทย

  it("ขายของที่ค้างครบ 1 วันเกม: ราคา × ดาว − ค่าสะดวก 10% · ของที่เพิ่งใส่ยังไม่ขาย", async () => {
    await put({ itemId: "crop.spring.fast", star: 3, qty: 10, movedAt: new Date(cutoff.getTime() - GAME_DAY_MS) });
    await put({ itemId: "crop.spring.fast", star: 1, qty: 5, movedAt: new Date(cutoff.getTime() - GAME_DAY_MS + 1) });
    const [r] = await withTx(db, (tx) => cutShippingBin(tx, 1, cutoff, { seasonAt: spring }));
    const gross = sellQuote(BALANCE.crops.slots.fast.sellPrice * BALANCE.crops.starPriceMultiplier[2]!, 0, 10, "cropAndLivestock").total;
    expect(r).toEqual({ playerId: pid, gross, fee: Math.ceil(gross * BALANCE.shippingBin.feeRatio), net: gross - Math.ceil(gross * 0.1) });
    expect(await cash()).toBe(r!.net);
    const left = await db.select().from(inventoryItems);
    expect(left.map((x) => x.qty)).toEqual([5]);
  });

  it("ฤดูหนาวคูณ winterSellMultiplier · ของเน่า/ไม่รู้จัก ไม่ขาย (ค้างใน Bin)", async () => {
    const old = new Date(EPOCH);
    await put({ itemId: "crop.winter.long", qty: 1, movedAt: old });
    await put({ itemId: "crop.winter.long", qty: 1, rotten: true, movedAt: old });
    await put({ itemId: "rock", qty: 1, movedAt: old });
    const [r] = await withTx(db, (tx) => cutShippingBin(tx, 1, cutoff, { seasonAt: () => "winter" }));
    expect(r!.gross).toBe(sellQuote(BALANCE.crops.slots.long.sellPrice * BALANCE.crops.winterSellMultiplier, 0, 1, "cropAndLivestock").total);
    expect((await db.select().from(inventoryItems)).length).toBe(2);
  });

  it("ความสด (#53): ลดดาวแล้วขายตามดาวใหม่ · อายุครบเน่าไม่ขาย แม้ไม่มีใครติดป้าย · ใน Bin เดินช้าครึ่งหนึ่ง", async () => {
    const { dropQualityRealHours: DROP, rotRealHours: ROT } = BALANCE.spoilage, dwell = (cutoff.getTime() - EPOCH) / H * BALANCE.spoilage.rateMultiplier.shippingBin;
    const aged = (star: number, hoursAtCutoff: number) => put({ itemId: "crop.spring.fast", star, qty: 10, movedAt: new Date(EPOCH), agedAt: new Date(EPOCH), agedSeconds: (hoursAtCutoff - dwell) * 3600 });
    await aged(4, DROP - 0.1); // ยังสด
    await aged(4, DROP); //      → 3★
    await aged(1, DROP); //      → 1★ ราคาเต็ม
    await aged(5, ROT); //       เน่า
    const [r] = await withTx(db, (tx) => cutShippingBin(tx, 1, cutoff, { seasonAt: spring }));
    let supplyS = 0;
    let expectedGross = 0;
    for (const star of [4, 3, 1]) {
      const quote = sellQuote(BALANCE.crops.slots.fast.sellPrice * BALANCE.crops.starPriceMultiplier[star - 1]!, supplyS, 10, "cropAndLivestock");
      expectedGross += quote.total;
      supplyS = quote.newSupplyS;
    }
    expect(r!.gross).toBe(expectedGross);
    expect((await db.select().from(inventoryItems)).map((x) => x.star)).toEqual([5]);
  });

  it("ผ่าน scheduler: รันงวดเดิมซ้ำ/restart ไม่จ่ายเบิ้ล · ไล่งวดตกหล่นได้", async () => {
    await put({ itemId: "crop.spring.medium", qty: 2, movedAt: new Date(EPOCH) });
    const s = () => createScheduler(db, EPOCH, [shippingBinJob({ seasonAt: spring })]);
    await s().tick(EPOCH); // งวด 0: ของยังค้างไม่ครบ
    expect(await cash()).toBe(0);
    await s().tick(EPOCH + 2 * BIN_PERIOD_MS + 1); // ปิดไปข้าม 2 งวด → ทำงวด 1, 2
    const after = await cash();
    const gross = sellQuote(BALANCE.crops.slots.medium.sellPrice, 0, 2, "cropAndLivestock").total;
    expect(after).toBe(gross - Math.ceil(gross * BALANCE.shippingBin.feeRatio));
    await s().tick(EPOCH + 2 * BIN_PERIOD_MS + 2);
    expect(await cash()).toBe(after);
    expect((await db.select().from(economyLedger).where(eq(economyLedger.playerId, pid))).length).toBe(1);
  });

  it("persists global supply S from sales and recovers it by completed game-day steps", async () => {
    const firstCutoff = new Date(EPOCH + BIN_PERIOD_MS);
    await put({ itemId: "crop.spring.fast", qty: 10, movedAt: new Date(EPOCH) });
    const firstQuote = sellQuote(BALANCE.crops.slots.fast.sellPrice, 0, 10, "cropAndLivestock");
    await withTx(db, (tx) => cutShippingBin(tx, 1, firstCutoff, { seasonAt: spring }));
    const [firstState] = await db.select().from(marketItems);
    expect(firstState).toMatchObject({ itemId: "crop.spring.fast", supplyS: firstQuote.newSupplyS, updatedAt: firstCutoff });

    const secondCutoff = new Date(firstCutoff.getTime() + BIN_PERIOD_MS);
    await put({ itemId: "crop.spring.fast", qty: 1, movedAt: firstCutoff });
    const recoveredS = recover(firstState!.supplyS, BIN_PERIOD_MS / GAME_DAY_MS);
    const secondQuote = sellQuote(BALANCE.crops.slots.fast.sellPrice, recoveredS, 1, "cropAndLivestock");
    const [sale] = await withTx(db, (tx) => cutShippingBin(tx, 2, secondCutoff, { seasonAt: spring }));
    const [secondState] = await db.select().from(marketItems);
    expect(sale!.gross).toBe(secondQuote.total);
    expect(secondState).toMatchObject({ supplyS: secondQuote.newSupplyS, updatedAt: secondCutoff });
  });
});

// กติกาทดสอบตามสัญญา #80 (ตัวเลขทดสอบเท่านั้น — กติกาจริงอยู่ใน #80)
const fakeRules: BillingRules = {
  billStatus(b, now) {
    const h = (now - b.issuedAtMs) / H;
    const grace = BALANCE.absentPlayer.graceRealHours;
    if (h < grace) return { phase: "grace", lateFee: 0, graceLeftHours: grace - h, warn: grace - h <= BALANCE.absentPlayer.warnWhenGraceLeftHours };
    return { phase: "late", lateFee: Math.floor(b.amount * 0.05), graceLeftHours: 0, warn: false };
  },
  autoPay(cash, due) {
    const paid = [];
    for (const b of due) if (b.amount <= cash) { cash -= b.amount; paid.push(b); }
    return { paid, cashLeft: cash };
  },
  planSeizure(debt, a) {
    const c = Math.min(debt, a.cash);
    let rest = debt - c;
    const silo = [];
    for (const s of a.silo) { if (rest <= 0) break; const v = Math.floor(s.marketValue * s.freshnessRatio * 0.75); silo.push({ id: s.id, value: v }); rest -= v; }
    return { take: { cash: c, silo, livestock: [], extraPlots: [] }, remainingDebt: Math.max(0, rest) };
  },
};
const deps = { rules: fakeRules, siloValue: () => ({ marketValue: 100, freshnessRatio: 1 }) };
const bill = (amount: number, issuedAt: number, key = `t:${amount}:${issuedAt}`) =>
  withTx(db, (tx) => issueBill(tx, { playerId: pid, kind: "upkeep", amount, issuedAt: new Date(issuedAt), idempotencyKey: key }));

describe("บิล", () => {
  it("ออกบิลซ้ำคีย์เดิม = ใบเดียว", async () => {
    expect(await bill(50, EPOCH, "k")).not.toBeNull();
    expect(await bill(50, EPOCH, "k")).toBeNull();
  });

  it("Auto-Pay: เงินพอ → หักผ่าน ledger + ปิดบิล + เหตุการณ์", async () => {
    await grant(100);
    await bill(60, EPOCH);
    await withTx(db, (tx) => runBilling(tx, 1, new Date(EPOCH + REAL_DAY_MS), deps));
    expect(await cash()).toBe(40);
    expect((await db.select().from(bills))[0]!.paidAt).not.toBeNull();
  });

  it("เงินไม่พอในช่วงผ่อนผัน → ไม่ยึด · เหลือ ≤24 ชม. → เตือน", async () => {
    await grant(10);
    await bill(60, EPOCH);
    const r1 = await withTx(db, (tx) => runBilling(tx, 1, new Date(EPOCH + REAL_DAY_MS), deps));
    expect(r1[0]).toMatchObject({ paid: [], seized: 0, warn: false });
    const r2 = await withTx(db, (tx) => runBilling(tx, 2, new Date(EPOCH + 2 * REAL_DAY_MS), deps));
    expect(r2[0]).toMatchObject({ seized: 0, warn: true });
    expect(await cash()).toBe(10);
  });

  it("เลยผ่อนผัน → ค่าปรับ + ยึดเงินสดก่อนแล้ว Silo เท่ายอดค้าง · บิลปิด", async () => {
    await grant(10);
    await db.insert(inventoryItems).values([
      { playerId: pid, container: "silo", itemId: "crop.spring.fast", qty: 1 },
      { playerId: pid, container: "silo", itemId: "crop.spring.fast", qty: 1 },
      { playerId: pid, container: "silo", itemId: "crop.spring.fast", qty: 1 },
    ]);
    await bill(100, EPOCH);
    const [r] = await withTx(db, (tx) => runBilling(tx, 3, new Date(EPOCH + 3 * REAL_DAY_MS), deps));
    // ค้าง 100 + ปรับ 5 = 105 → เงินสด 10 + Silo 75 + 75 (ชิ้นที่ 3 ไม่แตะ)
    expect(r).toMatchObject({ lateFee: 5, seized: 160 });
    expect(await cash()).toBe(0);
    expect((await db.select().from(inventoryItems)).length).toBe(1);
    expect((await db.select().from(bills))[0]!.paidAt).not.toBeNull();
  });

  it("ราคายึด Silo ตามความสด (#53): สด ×1 · ลดดาวแล้ว ×0.5 ของราคาดาวเดิม · เน่า/ไม่รู้จัก ไม่ยึด", async () => {
    const at = EPOCH + REAL_DAY_MS, full = Math.floor(BALANCE.crops.slots.fast.sellPrice * BALANCE.crops.starPriceMultiplier[2]!) * 2;
    const row = (hours: number, itemId = "crop.spring.fast") => ({ itemId, star: 3, qty: 2, rotten: false, agedSeconds: hours * 3600, agedAt: new Date(EPOCH) }) as typeof inventoryItems.$inferSelect;
    const inSilo = 24 * BALANCE.spoilage.rateMultiplier.silo;
    expect(siloValue(row(0), at)).toEqual({ marketValue: full, freshnessRatio: 1 });
    expect(siloValue(row(BALANCE.spoilage.dropQualityRealHours - inSilo), at)).toEqual({ marketValue: full, freshnessRatio: 0.5 });
    expect(siloValue(row(BALANCE.spoilage.rotRealHours - inSilo), at)).toBeNull();
    expect(siloValue(row(0, "rock"), at)).toBeNull();
  });

  it("job ผ่าน scheduler รันงวดเดิมซ้ำ → หักครั้งเดียว", async () => {
    await grant(100);
    await bill(60, EPOCH);
    const s = () => createScheduler(db, EPOCH, [billingJob(deps)]);
    await s().tick(EPOCH + REAL_DAY_MS);
    await s().tick(EPOCH + REAL_DAY_MS + 5);
    expect(await cash()).toBe(40);
  });

  it("ยังไม่มีกติกา #80: ไม่มีบิล = ไม่พัง · มีบิล = พังพร้อมบอกเหตุ", async () => {
    await expect(withTx(db, (tx) => runBilling(tx, 1, new Date(EPOCH), { ...deps, rules: pendingBillingRules }))).resolves.toEqual([]);
    await bill(1, EPOCH);
    await expect(withTx(db, (tx) => runBilling(tx, 1, new Date(EPOCH), { ...deps, rules: pendingBillingRules }))).rejects.toThrow(/#80/);
  });
});

describe("Absence Summary", () => {
  it("รวมยอดขาย Bin, บิลที่หัก, ค่าปรับ, ของที่ถูกยึด, คำเตือน, ถูกขโมย ตั้งแต่ออฟไลน์", async () => {
    const since = new Date(EPOCH - 1);
    await grant(100);
    await bill(60, EPOCH);
    await put({ itemId: "crop.spring.fast", qty: 1, movedAt: new Date(EPOCH) });
    await withTx(db, (tx) => cutShippingBin(tx, 1, new Date(EPOCH + BIN_PERIOD_MS), { seasonAt: spring }));
    await withTx(db, (tx) => runBilling(tx, 1, new Date(EPOCH + REAL_DAY_MS), deps));
    const [{ id: thief }] = await db.insert(players).values({ name: "thief" }).returning({ id: players.id });
    await db.insert(theftEvents).values([
      { thiefId: thief, victimId: pid, target: "crop", outcome: "success", itemId: "crop.spring.fast", qty: 2, value: 60, createdAt: new Date(EPOCH + H) },
      { thiefId: thief, victimId: pid, target: "crop", outcome: "interrupted", qty: 0, createdAt: new Date(EPOCH + H) },
    ]);
    const s = await absenceSummary(db, pid, since);
    const gross = sellQuote(BALANCE.crops.slots.fast.sellPrice, 0, 1, "cropAndLivestock").total;
    const net = gross - Math.ceil(gross * BALANCE.shippingBin.feeRatio);
    expect(s).toMatchObject({ binIncome: net, binSales: 1, billsPaid: 60, billsPaidCount: 1, lateFees: 0, seizedValue: 0, warning: null });
    expect(s.theft.crop).toEqual({ times: 1, qty: 2, value: 60 });
    expect(s.theft.shippingBin.times).toBe(0);
  });
});
