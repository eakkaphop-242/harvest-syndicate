/**
 * ลองเวลาโลก (#40) บนเครื่อง — `pnpm try:world`
 * ใช้ DB ในหน่วยความจำเสมอ (จำลองเวลาไปข้างหน้า จะได้ไม่ทำให้โลกจริงใน DB เพี้ยน)
 * ดูโลกจริงของ server: `pnpm dev` แล้วเปิด http://localhost:2567/api/world
 */
import { BALANCE } from "../src/shared/balance-config.js";
import { createScheduler } from "../src/server/core/scheduler.js";
import { setRuntime } from "../src/server/core/runtime.js";
import { createMemoryDb } from "../src/server/db/memory-db.js";
import { BIN_PERIOD_MS, calendar, lastCutoff, REAL_DAY_MS } from "../src/server/modules/world/clock.js";
import { forecast, initWorld } from "../src/server/modules/world/service.js";
import { worldModule } from "../src/server/modules/world/index.js";
import type { Job } from "../src/server/core/scheduler.js";

const TH = (t: number) => new Date(t).toLocaleString("th-TH", { timeZone: BALANCE.worldCutoff.timeZone, dateStyle: "medium", timeStyle: "short" });
const SEASON_TH = { spring: "ใบไม้ผลิ", summer: "ร้อน", autumn: "ใบไม้ร่วง", winter: "หนาว" } as const;
const WX_TH = { sunny: "☀️ แดด", rain: "🌧️ ฝน", storm: "⛈️ พายุ", snow: "❄️ หิมะ" } as const;

const { db, close } = await createMemoryDb();
const now = Date.now();
const world = await initWorld(db, { now });
setRuntime({ db, world });

const cal = calendar(now, world.epoch);
console.log(`โลกเริ่ม (epoch) : ${TH(world.epoch)}  ← ตัดรอบ ${BALANCE.worldCutoff.hourLocal}:00 ล่าสุด`);
console.log(`ตอนนี้          : ${TH(now)} = ปี ${cal.year} เดือน ${cal.month} วันที่ ${cal.dayOfMonth}/48 ฤดู${SEASON_TH[cal.season]} (${cal.isNight ? "กลางคืน" : "กลางวัน"} นาทีที่ ${cal.minuteOfDay}/30)`);
console.log(`ตัดรอบวันถัดไป   : ${TH(lastCutoff(now) + REAL_DAY_MS)} · ตัด Bin ถัดไป: ${TH(world.epoch + (Math.floor((now - world.epoch) / BIN_PERIOD_MS) + 1) * BIN_PERIOD_MS)}`);

console.log("\nอากาศ 12 วันจริงแรก (= 1 ปีเกม) — แต่ละฤดูมีวันฝน/หิมะตาม BALANCE.weather สุ่มแค่วันไหน:");
const year = await (await import("../src/server/modules/world/service.js")).ensureWeather(db, world.worldSeed, 0, 11);
console.table(year.map((w) => ({ "วันจริง (= เดือน)": w.day + 1, "ฤดู": SEASON_TH[calendar(world.epoch + w.day * REAL_DAY_MS, world.epoch).season], "อากาศ": WX_TH[w.kind] })));
console.log("พยากรณ์ (วันนี้ + พรุ่งนี้):", (await forecast(db, world, cal.realDay)).map((w) => WX_TH[w.kind]).join(" → "));

// scheduler: งานจริงของโลก + งานตัวอย่างนับรอบ Bin
const binRuns: number[] = [];
const demoBin: Job = { name: "demo.bin", periodMs: BIN_PERIOD_MS, run: async (_tx, p) => void binRuns.push(p) };
const s = createScheduler(db, world.epoch, [...worldModule.jobs!, demoBin]);
const show = (label: string, rs: Awaited<ReturnType<typeof s.tick>>) =>
  console.log(`${label.padEnd(36)} → ${rs.length ? rs.map((r) => `${r.job}#${r.period} ${r.status}`).join(", ") : "ไม่มีงานค้าง"}`);

console.log("\nScheduler:");
show("1) เปิด server", await s.tick(now));
show("2) tick ซ้ำทันที (ต้องไม่ทำซ้ำ)", await s.tick(now + 1000));
show("3) ปิด server 2 วันแล้วเปิดใหม่", await createScheduler(db, world.epoch, [...worldModule.jobs!, demoBin]).tick(now + 2 * REAL_DAY_MS));
show("4) tick ซ้ำอีกรอบ", await s.tick(now + 2 * REAL_DAY_MS + 1000));
console.log(`รอบ Bin ที่ทำ: ${binRuns.join(", ")} (${binRuns.length} รอบ = ทุก ${BALANCE.shippingBinCutoffHours} ชม. ไม่มีซ้ำ ไม่มีตกหล่น)`);
await close();
