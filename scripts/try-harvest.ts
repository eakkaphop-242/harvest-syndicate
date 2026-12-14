/**
 * ลองเก็บเกี่ยว: จำนวนผล + ดาว + ราคาขาย (#52) — `pnpm try:harvest [เลขสุ่ม]`
 * ส่วน 1–3 เรียกสูตรจริงใน `src/shared/crop-harvest.ts` · ส่วน 4 เก็บผ่าน server จริง (DB ในหน่วยความจำ)
 * ไม่ใส่เลขสุ่ม = ใช้เลข 1 (ผลเท่าเดิมทุกครั้ง) · ใส่เลขอื่นเพื่อดูดวงแบบอื่น
 */
import { eq } from "drizzle-orm";
import { BALANCE } from "../src/shared/balance-config.js";
import { rollHarvest, sellPrice, type HarvestFertilizer, type Star } from "../src/shared/crop-harvest.js";
import { parseCropItem } from "../src/shared/items.js";
import { inventoryItems } from "../src/server/db/schema/index.js";
import { HOUR, MIN, checker, openTryFarm, seeded } from "./lib/try-kit.js";

const seed = process.argv[2] === undefined ? 1 : Number(process.argv[2]);
if (!Number.isInteger(seed)) {
  console.error("เลขสุ่มต้องเป็นจำนวนเต็ม เช่น pnpm try:harvest 7");
  process.exit(1);
}
const { check, done } = checker();
const STARS: Star[] = [1, 2, 3, 4, 5];
const pct = (x: number) => `${(x * 100).toFixed(1)}%`.padStart(6);

// ---------- 1. โอกาสดาว ----------
// ค่าที่ต้องได้พิมพ์จากมติใน docs/core/14 + 28 ตรง ๆ (ไม่คำนวณจากโค้ด จะได้จับได้ถ้าโค้ดเพี้ยนจากมติ)
const N = 40_000;
const cases: { name: string; watered: boolean; fert: HarvestFertilizer; skill: number; want: number[] }[] = [
  { name: "รดไม่ครบ (ปุ๋ยปลา+ทักษะเต็มก็ไม่ช่วย)", watered: false, fert: "fishEmulsion", skill: 1, want: [100, 0, 0, 0, 0] },
  { name: "รดครบ", watered: true, fert: "none", skill: 0, want: [65, 0, 25, 10, 0] },
  { name: "รดครบ + ปุ๋ยหมัก (ไม่เปลี่ยนดาว)", watered: true, fert: "compost", skill: 0, want: [65, 0, 25, 10, 0] },
  { name: "รดครบ + ทักษะเต็ม", watered: true, fert: "none", skill: 1, want: [51, 10, 25, 10, 4] },
  { name: "รดครบ + ปุ๋ยคอก", watered: true, fert: "manure", skill: 0, want: [45, 0, 37, 18, 0] },
  { name: "รดครบ + ปุ๋ยปลา", watered: true, fert: "fishEmulsion", skill: 0, want: [25, 0, 40, 25, 10] },
  { name: "รดครบ + ปุ๋ยปลา + ทักษะเต็ม", watered: true, fert: "fishEmulsion", skill: 1, want: [15, 10, 36, 25, 14] },
];
console.log(`1) โอกาสดาว — สุ่มเก็บกรณีละ ${N.toLocaleString("en")} ต้น (เลขสุ่ม ${seed})\n`);
console.log(`   ${"".padEnd(40)}${STARS.map((s) => `${s}★`.padStart(7)).join("")}   ราคาเฉลี่ย`);
const rng = seeded(seed);
for (const c of cases) {
  const n = [0, 0, 0, 0, 0];
  let fruits = 0;
  for (let i = 0; i < N; i++) for (const s of rollHarvest("long", c.watered, c.fert, c.skill, rng).stars) { n[s - 1]!++; fruits++; }
  const got = n.map((x) => x / fruits);
  const avg = got.reduce((a, g, i) => a + g * BALANCE.crops.starPriceMultiplier[i]!, 0);
  console.log(`   ${c.name.padEnd(40)}${got.map((g) => ` ${pct(g)}`).join("")}   ×${avg.toFixed(3)}`);
  check(`   ตรงมติ ${c.want.join("/")}% (คลาดได้ 1%)`, got.every((g, i) => Math.abs(g * 100 - c.want[i]!) <= 1));
}

console.log("   (Demo มีแค่ปุ๋ยหมัก · ปุ๋ยคอก/ปุ๋ยปลา/ทักษะยังไม่เปิดในเกม)");

// ---------- 2. จำนวนผล + ดาวทีละผล ----------
console.log("\n2) จำนวนผลต่อ 1 ต้น");
const counts = (slot: "fast" | "regrow") => Array.from({ length: N }, () => rollHarvest(slot, true, "none", 0, rng).stars.length);
const fast = counts("fast"), regrow = counts("regrow");
const extra = fast.filter((x) => x === 2).length / N;
check("พืชเก็บครั้งเดียว ได้ 1 ผล มีโอกาส 10% ได้ 2 ผล", fast.every((x) => x === 1 || x === 2) && Math.abs(extra - 0.1) <= 0.01, `ได้ 2 ผล ${pct(extra).trim()}`);
check("พืชเก็บซ้ำ ได้ 3 ผลเสมอ", regrow.every((x) => x === 3));
const samples = Array.from({ length: 8 }, () => rollHarvest("regrow", true, "none", 0, rng).stars.map((s) => `${s}★`).join(" "));
console.log(`   ตัวอย่างเก็บซ้ำ 8 ต้น (ดาวไม่ต้องเท่ากันในต้นเดียว): ${samples.join(" | ")}`);

// ---------- 3. ราคา ----------
console.log("\n3) ราคาขายต่อ 1 ผล (เหรียญ)");
console.log(`   ${"".padEnd(22)}${STARS.map((s) => `${s}★`.padStart(6)).join("")}`);
for (const slot of ["fast", "medium", "regrow", "long"] as const)
  for (const season of ["spring", "winter"] as const)
    console.log(`   ${`${slot} ${season === "winter" ? "(หนาว ×0.8)" : "(ปกติ)"}`.padEnd(22)}${STARS.map((s) => String(sellPrice(slot, s, season)).padStart(6)).join("")}`);
check("fast ปกติ = 30/34/39/45/60", STARS.map((s) => sellPrice("fast", s, "spring")).join("/") === "30/34/39/45/60");
check("long หนาว = 480/552/624/720/960", STARS.map((s) => sellPrice("long", s, "winter")).join("/") === "480/552/624/720/960");

// ---------- 4. ผ่าน server ----------
console.log("\n4) เก็บผ่าน server (สูตรเก็บเกี่ยว + Stamina ตัวจริง · การโต/กระเป๋ายังเป็นตัวแทน)");
const g = await openTryFarm(seeded(seed));
try {
  await g.db.insert(inventoryItems).values([
    { playerId: g.playerId, container: "backpack", slot: 0, itemId: "seed.spring.fast", qty: 8 },
    { playerId: g.playerId, container: "backpack", slot: 1, itemId: "seed.spring.regrow", qty: 2 },
  ]);
  let now = g.epoch + HOUR;
  const tick = () => (now += 600);
  const row = [1, 2, 3, 4, 5, 6].map((x) => [x, 5] as const);
  const fastTiles = [...row, [1, 6], [2, 6]] as (readonly [number, number])[];
  for (const [x, y] of fastTiles) {
    await g.act("till", x, y, tick());
    await g.act("water", x, y, tick());
    await g.act("plant", x, y, tick(), "seed.spring.fast");
  }
  now += 30 * MIN;
  let total = 0, coins = 0;
  const harvest = async (x: number, y: number) => {
    const { harvested = [] } = await g.act("harvest", x, y, tick());
    for (const s of harvested) { total += s.count; coins += s.count * sellPrice(parseCropItem(s.itemId)!.slot, s.star, "spring"); }
    return harvested;
  };
  for (const [x, y] of fastTiles) await harvest(x, y);
  console.log(`   ต้นหอม (fast) 8 ต้น รดครบ → ${total} ผล ขายได้ ${coins} เหรียญ`);
  check("8 ต้นได้ 8–16 ผล", total >= 8 && total <= 16);
  check("เก็บแล้วช่องว่าง เก็บซ้ำไม่ได้", (await g.act("harvest", 1, 5, tick()).then(() => "ok", (e) => e.code)) === "farm.invalid_tile");

  // เก็บซ้ำ: ช่องหนึ่งรดครบ อีกช่องขาดน้ำกลางทาง
  for (const x of [3, 4]) {
    await g.act("till", x, 6, tick());
    await g.act("water", x, 6, tick());
    await g.act("plant", x, 6, tick(), "seed.spring.regrow");
  }
  now += HOUR;
  await g.act("water", 3, 6, tick()); // รดต่อก่อนแห้ง
  now += 26 * HOUR;
  await g.act("water", 4, 6, tick()); // ปล่อยแห้งไป ~3 ชม. แล้วค่อยรด
  now += 2 * HOUR;
  const wet = await harvest(3, 6), dry = await harvest(4, 6);
  const show = (h: typeof wet) => h.map((s) => `${s.star}★ ×${s.count}`).join(" + ");
  const qty = (h: typeof wet) => h.reduce((a, s) => a + s.count, 0);
  check("สตรอว์เบอร์รี (regrow) รดครบ ได้ 3 ผล", qty(wet) === 3, show(wet));
  check("สตรอว์เบอร์รี ขาดน้ำกลางทาง ได้ 3 ผล แต่ 1★ ทุกผล", qty(dry) === 3 && dry.every((s) => s.star === 1), show(dry));
  check("เก็บแล้วต้นยังอยู่ แต่ยังไม่สุกรอบใหม่", (await g.act("harvest", 3, 6, tick()).then(() => "ok", (e) => e.code)) === "farm.not_ready");

  const bag = (await g.db.select().from(inventoryItems).where(eq(inventoryItems.playerId, g.playerId))).filter((r) => r.itemId.startsWith("crop."));
  console.log(`   กระเป๋า: ${bag.sort((a, b) => a.slot - b.slot).map((r) => `[${r.slot}] ${r.itemId} ${r.star}★ ×${r.qty}`).join(" · ")}`);
  check("ผักในกระเป๋า = ผลที่เก็บได้ทั้งหมด", bag.reduce((a, r) => a + r.qty, 0) === total, `${total} ผล`);
} finally {
  await g.close();
}
process.exit(done());
