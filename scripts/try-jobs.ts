/**
 * ลองงานตามรอบ (#81) — `pnpm try:jobs`
 * จำลอง: ผู้เล่นโยนผักลง Bin → ตัดรอบ 6 ชม. → ออฟไลน์ 4 วันมีบิลค้าง → ถูกขโมย → กลับมาเห็น Absence Summary
 * ใช้ DB ในหน่วยความจำเสมอ (จำลองเวลาไปข้างหน้า) · กติกาบิลใช้ "กติกาทดสอบ" จนกว่า #80 จะเสร็จ
 */
import { eq } from "drizzle-orm";
import { BALANCE } from "../src/shared/balance-config.js";
import { createScheduler } from "../src/server/core/scheduler.js";
import { absenceSummary } from "../src/server/db/events.js";
import { changeCash } from "../src/server/db/ledger.js";
import { createMemoryDb } from "../src/server/db/memory-db.js";
import { inventoryItems, players, theftEvents } from "../src/server/db/schema/index.js";
import { withTx } from "../src/server/db/tx.js";
import { billingJob, issueBill, type BillingRules } from "../src/server/modules/market/billing.js";
import { shippingBinJob } from "../src/server/modules/market/shipping-bin.js";
import { BIN_PERIOD_MS, calendar, GAME_DAY_MS, lastCutoff, REAL_DAY_MS } from "../src/server/modules/world/clock.js";

const H = 3_600_000;
const TH = (t: number) => new Date(t).toLocaleString("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

// กติกาทดสอบ (แทน #80 ชั่วคราว): ผ่อนผัน/เตือนจาก BALANCE · ค่าปรับเรียบง่าย · ยึดเงินสด→Silo×75%
const testRules: BillingRules = {
  billStatus(b, now) {
    const h = (now - b.issuedAtMs) / H, g = BALANCE.absentPlayer.graceRealHours;
    if (h < g) return { phase: "grace", lateFee: 0, graceLeftHours: g - h, warn: g - h <= BALANCE.absentPlayer.warnWhenGraceLeftHours };
    // ต้นเดียว ไม่มีเพดาน (ทบต้น/เพดานยังไม่เคาะ — #80): วันที่ d ใช้อัตราของขั้นล่าสุดที่ fromDay ≤ d
    const lastDay = Math.floor(h / 24) + 1;
    let ratio = 0;
    for (let d = 1; d <= lastDay; d++) ratio += [...BALANCE.absentPlayer.lateFeePerDay].reverse().find((s) => d >= s.fromDay)?.ratio ?? 0;
    return { phase: "late", lateFee: Math.floor(b.amount * ratio), graceLeftHours: 0, warn: false };
  },
  autoPay(cash, due) { const paid = []; for (const b of due) if (b.amount <= cash) { cash -= b.amount; paid.push(b); } return { paid, cashLeft: cash }; },
  planSeizure(debt, a) {
    const c = Math.min(debt, a.cash); let rest = debt - c; const silo = [];
    for (const s of a.silo) { if (rest <= 0) break; const v = Math.floor(s.marketValue * s.freshnessRatio * (1 - BALANCE.seizureAndAuction.seizureValuationDiscountRatio)); silo.push({ id: s.id, value: v }); rest -= v; }
    return { take: { cash: c, silo, livestock: [], extraPlots: [] }, remainingDebt: Math.max(0, rest) };
  },
};

const { db, close } = await createMemoryDb();
const EPOCH = lastCutoff(Date.now());
const season = (t: number) => calendar(t, EPOCH).season;
const jobs = [shippingBinJob({ seasonAt: season }), billingJob({ rules: testRules, siloValue: () => ({ marketValue: 30, freshnessRatio: 1 }) })];
const tick = (t: number) => createScheduler(db, EPOCH, jobs).tick(t);
const [{ id: me }] = await db.insert(players).values({ name: "แดง" }).returning({ id: players.id });
const [{ id: thief }] = await db.insert(players).values({ name: "โจร" }).returning({ id: players.id });
const cash = async () => (await db.select().from(players).where(eq(players.id, me)))[0]!.cash;
await tick(EPOCH);

const t0 = EPOCH + 2 * H; // 06:00
await withTx(db, (tx) => changeCash(tx, { playerId: me, delta: BALANCE.starter.coins, reason: "starter" }));
console.log(`${TH(t0)} แดงเริ่มด้วยเงิน ${await cash()} · โยนต้นหอม★3 ×10 ลง Bin + เก็บผัก 4 ชิ้นใน Silo`);
await db.insert(inventoryItems).values([
  { playerId: me, container: "shippingBin", itemId: "crop.spring.fast", star: 3, qty: 10, movedAt: new Date(t0) },
  ...[1, 2, 3, 4].map(() => ({ playerId: me, container: "silo" as const, itemId: "crop.spring.fast", qty: 1 })),
]);
const late = EPOCH + BIN_PERIOD_MS - GAME_DAY_MS + 60_000;
await db.insert(inventoryItems).values({ playerId: me, container: "shippingBin", itemId: "crop.spring.fast", qty: 3, movedAt: new Date(late) });
console.log(`${TH(late)} โยนเพิ่ม ×3 (เหลือไม่ถึง 1 วันเกมก่อนตัดรอบ → ต้องรอรอบถัดไป)`);

const r1 = await tick(EPOCH + BIN_PERIOD_MS);
console.log(`${TH(EPOCH + BIN_PERIOD_MS)} ตัดรอบ Bin → ${r1.map((r) => `${r.job}#${r.period} ${r.status}`).join(", ")} · เงิน ${await cash()}`);
const again = await tick(EPOCH + BIN_PERIOD_MS + 1000);
console.log(`${TH(EPOCH + BIN_PERIOD_MS + 1000)} tick ซ้ำ → ${again.length ? "มีงาน (ผิด)" : "ไม่มีงานซ้ำ"} · เงิน ${await cash()}`);

const offline = EPOCH + 7 * H; // 11:00 แดงออฟไลน์
await withTx(db, (tx) => issueBill(tx, { playerId: me, kind: "upkeep(ตัวอย่าง)", amount: 500, issuedAt: new Date(EPOCH + REAL_DAY_MS), idempotencyKey: "demo:bill:1" }));
await db.insert(theftEvents).values({ thiefId: thief, victimId: me, target: "crop", outcome: "success", itemId: "crop.spring.medium", qty: 2, value: 300, createdAt: new Date(EPOCH + 30 * H) });
console.log(`${TH(offline)} แดงออฟไลน์ · มีบิลตัวอย่าง 500 ออกพรุ่งนี้ 04:00 · ระหว่างนั้นโดนขโมยผัก 2 ต้น`);

const back = EPOCH + 5 * REAL_DAY_MS + 3 * H;
const caught = await tick(back);
console.log(`${TH(back)} แดงกลับมา (server ไล่งานที่ค้าง ${caught.length} งวด) · เงิน ${await cash()}\n`);
const s = await absenceSummary(db, me, new Date(offline));
console.log(`สรุปสั้น: ขาย Bin ได้ ${s.binIncome} · บิลหัก ${s.billsPaid} · ค่าปรับ ${s.lateFees} · ถูกยึด ${s.seizedValue} · ถูกขโมยผัก ${s.theft.crop.qty} ต้น (มูลค่า ${s.theft.crop.value})`);
console.log("\nAbsence Summary ที่ client จะได้ (JSON):");
console.log(JSON.stringify(s, null, 2));
await close();
