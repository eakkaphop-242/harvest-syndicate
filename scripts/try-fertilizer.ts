/**
 * ลองปุ๋ยครบวงจร (#79) — `pnpm try:fertilizer`
 * ต้นเหี่ยว → ผักเน่า → ปุ่ม "ทำปุ๋ย" → ใส่ดิน → ผักสุกเร็วขึ้น · ผ่าน server จริง กติกาจริงทุกตัว (DB ในหน่วยความจำ · จำลองเวลา)
 */
import { asc, eq } from "drizzle-orm";
import { BALANCE } from "../src/shared/balance-config.js";
import { inventoryItems } from "../src/server/db/schema/index.js";
import { HOUR, MIN, PLOT_TILES, checker, openTryFarm, seeded } from "./lib/try-kit.js";

const { check, done } = checker();
const g = await openTryFarm(seeded(1));
try {
  let now = g.epoch + HOUR;
  const code = (p: Promise<unknown>) => p.then(() => "ok", (e) => e.code ?? String(e));
  const go = (a: Parameters<typeof g.act>[0], [x, y]: readonly [number, number], item?: string) => code(g.act(a, x, y, (now += 600), item));
  const make = (bags: number) => code(g.farm.makeCompost(g.db, g.playerId, bags, now));
  const bag = () => g.db.select().from(inventoryItems).where(eq(inventoryItems.playerId, g.playerId)).orderBy(asc(inventoryItems.slot));
  const count = async (id: string, rotten = false) => (await bag()).filter((r) => r.itemId === id && r.rotten === rotten).reduce((n, r) => n + r.qty, 0);
  const give = (slot: number, itemId: string, qty: number) => g.db.insert(inventoryItems).values({ playerId: g.playerId, container: "backpack", slot, itemId, qty });
  const COMPOST = "fertilizer.compost", SEED = "seed.summer.fast";

  console.log("1) ต้นเหี่ยว → ผักเน่า → ปุ๋ยหมัก");
  await give(0, "seed.spring.long", 5);
  const old = PLOT_TILES.slice(0, 5);
  for (const t of old) { await go("till", t); await go("plant", t, "seed.spring.long"); }
  now = g.epoch + BALANCE.calendar.monthsPerSeason * 24 * HOUR + BALANCE.crops.seasonChangeGraceRealHours * HOUR;
  for (const t of old) await go("harvest", t);
  check("กวาดต้นเหี่ยว 5 ต้น = ผักเน่า 5 ชิ้น", (await count("crop.spring.long", true)) === 5);
  check("ขอทำ 3 ถุง (ต้องใช้ 6 ชิ้น) = ไม่พอ ของไม่หาย", (await make(3)) === "inventory.not_enough_rotten" && (await count("crop.spring.long", true)) === 5);
  check("ทำ 2 ถุง = ได้ปุ๋ย 2 เหลือผักเน่า 1", (await make(2)) === "ok" && (await count(COMPOST)) === 2 && (await count("crop.spring.long", true)) === 1);

  console.log("\n2) ใส่ปุ๋ย");
  await give(10, SEED, 5);
  const [a, b] = [old[0]!, old[1]!], raw = PLOT_TILES[10]!;
  check("ดินยังไม่พรวน = ใส่ไม่ได้", (await go("fertilize", raw, COMPOST)) === "farm.invalid_tile");
  check("ดินพรวนแล้ว = ใส่ได้", (await go("fertilize", a, COMPOST)) === "ok");
  check("ใส่ซ้ำช่องเดิม = ไม่ได้", (await go("fertilize", a, COMPOST)) === "farm.already_fertilized");
  for (const t of [a, b]) await go("water", t);
  const planted = now;
  for (const t of [a, b]) await go("plant", t, SEED);
  check("หว่านแล้วค่อยใส่ = ไม่ได้ ปุ๋ยไม่หาย", (await go("fertilize", b, COMPOST)) === "farm.invalid_tile" && (await count(COMPOST)) === 1);

  console.log("\n3) ผล");
  const base = BALANCE.crops.slots.fast.growRealMinutes, fast = base * BALANCE.crops.fertilizer.compost.growTimeMultiplier;
  now = planted + fast * MIN + 1000;
  const [withIt, without] = [await go("harvest", a), await go("harvest", b)];
  check(`ครบ ${fast} นาที: ช่องใส่ปุ๋ยสุก ช่องไม่ใส่ยังไม่สุก`, withIt === "ok" && without === "farm.not_ready");
  now = planted + base * MIN + 1200;
  check(`ครบ ${base} นาที: ช่องไม่ใส่ปุ๋ยสุก`, (await go("harvest", b)) === "ok");
  check("เก็บแล้วขึ้นรอบใหม่ ใส่ปุ๋ยช่องเดิมได้อีก", (await go("fertilize", a, COMPOST)) === "ok" && (await count(COMPOST)) === 0);
} finally {
  await g.close();
}
process.exit(done());
