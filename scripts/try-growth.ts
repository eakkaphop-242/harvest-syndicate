/**
 * ลองพืชโต (#51) — `pnpm try:growth`
 * ส่วน 1–3 เรียกสูตรจริงใน `src/shared/crop-growth.ts` แล้ววาดเส้นเวลา · ส่วน 4 ปลูกผ่าน server จริงข้ามฤดู (DB ในหน่วยความจำ)
 */
import { eq } from "drizzle-orm";
import { BALANCE } from "../src/shared/balance-config.js";
import { plotState, type PlotInput } from "../src/shared/crop-growth.js";
import { inventoryItems } from "../src/server/db/schema/index.js";
import { HOUR, MIN, checker, openTryFarm } from "./lib/try-kit.js";

const { check, done } = checker();
const C = BALANCE.crops;
const wet = (...h: number[]) => h.map((x) => ({ fromMs: x * HOUR, toMs: (x + C.soilWetRealHours) * HOUR }));
/** วาดทุก `step` ชม.: ░ แห้ง/หยุดโต · ▓ กำลังโต · ★ สุกพร้อมเก็บ · ✗ เหี่ยว */
function line(label: string, p: Omit<PlotInput, "plantedAtMs">, hours: number, step: number) {
  let s = "";
  for (let h = 0; h <= hours; h += step) {
    const st = plotState({ ...p, plantedAtMs: 0 }, h * HOUR), growing = !st.dry && !(h * HOUR >= (p.seasonEndMs ?? Infinity));
    s += st.withered ? "✗" : st.ready ? "★" : growing ? "▓" : "░";
  }
  console.log(`   ${label.padEnd(34)}${s}`);
}
const st = (p: Omit<PlotInput, "plantedAtMs">, h: number) => plotState({ ...p, plantedAtMs: 0 }, h * HOUR);

console.log("1) เวลาโต (1 ตัวอักษร = 2 ชม.)  ░ หยุดโต  ▓ กำลังโต  ★ สุก  ✗ เหี่ยว\n");
line("2 วัน รดวันละครั้ง", { slot: "long", wet: wet(0, 24) }, 72, 2);
line("2 วัน ลืมรด 10 ชม.", { slot: "long", wet: wet(0, 34) }, 72, 2);
line("2 วัน รดครั้งเดียว", { slot: "long", wet: wet(0) }, 72, 2);
line("2 วัน ไม่รดเลย", { slot: "long", wet: [] }, 72, 2);
line("4 ชม. รดครั้งเดียว", { slot: "medium", wet: wet(0) }, 72, 2);
console.log();
check("รดวันละครั้ง สุกที่ 48 ชม.", !st({ slot: "long", wet: wet(0, 24) }, 47.99).ready && st({ slot: "long", wet: wet(0, 24) }, 48).ready);
check("ลืมรด 10 ชม. สุกช้าไป 10 ชม. (58) ไม่ตาย", !st({ slot: "long", wet: wet(0, 34) }, 57.99).ready && st({ slot: "long", wet: wet(0, 34) }, 58).ready);
check("รดครั้งเดียว ค้างที่ 50%", st({ slot: "long", wet: wet(0) }, 72).progress === 0.5);
check("ปุ๋ยหมัก: ผัก 30 นาที สุกที่ 27 นาที", !st({ slot: "fast", wet: wet(0), fertilizer: "compost" }, 26.9 / 60).ready && st({ slot: "fast", wet: wet(0), fertilizer: "compost" }, 27 / 60).ready);

console.log("\n2) รดครบไหม (มีผลกับดาว)");
const whole = (p: Omit<PlotInput, "plantedAtMs">, h: number) => st(p, h).wateredWholeTime;
check("รดหลังหว่าน 5 นาที = ครบ · 6 นาที = ไม่ครบ", whole({ slot: "fast", wet: wet(5 / 60) }, 1) && !whole({ slot: "fast", wet: wet(6 / 60) }, 1));
check("รดต่อก่อนดินแห้ง = ครบ · ลืมรด 10 ชม. = ไม่ครบ", whole({ slot: "long", wet: wet(0, 20, 40) }, 60) && !whole({ slot: "long", wet: wet(0, 34) }, 60));
check("ดินแห้งหลังสุกแล้ว ยังนับว่าครบ", whole({ slot: "fast", wet: wet(0) }, 60));

console.log("\n3) พืชเก็บซ้ำ + สิ้นฤดู (สิ้นฤดูที่ชม. 40 · ผ่อนผัน 24 ชม.)\n");
const END = 40 * HOUR;
line("ผักดิบ 2 วัน", { slot: "long", wet: wet(0, 24, 48), seasonEndMs: END }, 72, 2);
line("ผักสุกแล้ว 4 ชม.", { slot: "medium", wet: wet(0), seasonEndMs: END }, 72, 2);
console.log();
const again = { slot: "regrow" as const, wet: wet(0, 24, 48), lastHarvestAtMs: 26 * HOUR };
check("เก็บซ้ำ: เก็บที่ชม. 26 → สุกรอบใหม่ที่ชม. 50", !st(again, 49.99).ready && st(again, 50).ready);
const raw = { slot: "long" as const, wet: wet(0, 24, 48), seasonEndMs: END };
check("ผักดิบหยุดโตที่ชม. 40 แล้วเหี่ยวที่ชม. 64", st(raw, 63).grownMs === END && !st(raw, 63.99).withered && st(raw, 64).withered);

console.log("\n4) ปลูกผ่าน server ข้ามฤดู (การโต/Stamina/ดาว ตัวจริง · กระเป๋า ตัวจริง)");
const g = await openTryFarm(() => 0.99);
try {
  const seasonEnd = g.epoch + BALANCE.calendar.monthsPerSeason * 24 * HOUR;
  await g.db.insert(inventoryItems).values(["seed.spring.fast", "seed.summer.fast"].map((itemId, slot) => ({ playerId: g.playerId, container: "backpack" as const, slot, itemId, qty: 4 })));
  const go = (a: Parameters<typeof g.act>[0], x: number, at: number, item?: string) => g.act(a, x, 5, at, item).then(() => "ok", (e) => e.code ?? String(e));
  let now = g.epoch + HOUR;
  for (const x of [1, 2]) { await go("till", x, (now += 600)); await go("plant", x, (now += 600), "seed.spring.fast"); await go("water", x, (now += 600)); }
  const planted = now;
  await go("till", 3, (now += 600));
  const wrong = await go("plant", 3, (now += 600), "seed.summer.fast");
  check("หว่านเมล็ดฤดูร้อนในใบไม้ผลิ → ไม่ได้", wrong === "farm.wrong_season", wrong);
  const summer = await g.db.select().from(inventoryItems).where(eq(inventoryItems.itemId, "seed.summer.fast"));
  check("  ...เมล็ดไม่หาย", summer[0]?.qty === 4);
  const early = await go("harvest", 1, planted + 20 * MIN);
  check("ผ่านไป 20 นาที ยังไม่สุก", early === "farm.not_ready", early);
  const ripe = await go("harvest", 1, seasonEnd + 23 * HOUR);
  check("หมดฤดูไป 23 ชม. ผักสุกยังเก็บได้", ripe === "ok", ripe);
  const late = await go("harvest", 2, seasonEnd + 24 * HOUR);
  const bag = (await g.db.select().from(inventoryItems)).filter((r) => r.itemId.startsWith("crop."));
  check("หมดฤดูครบ 24 ชม. ผักเหี่ยว เก็บกวาดได้ผักเน่า 1 ชิ้น", late === "ok" && bag.filter((r) => r.rotten).map((r) => r.qty).join() === "1", late);
  const now2 = await go("plant", 3, seasonEnd + 24 * HOUR + 1000, "seed.summer.fast");
  check("เข้าฤดูร้อนแล้วหว่านเมล็ดฤดูร้อนได้", now2 === "ok", now2);
} finally {
  await g.close();
}
process.exit(done());
