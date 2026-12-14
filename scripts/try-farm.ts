/**
 * ลอง Action ทำฟาร์มฝั่ง server (#76) — `pnpm try:farm`
 * ใช้ DB ในหน่วยความจำ + แมป dev-sandbox (แปลง 1 = ของแดง, แปลง 2 = ของดำ) · จำลองเวลาไปข้างหน้า
 * ⚠️ สคริปต์นี้ใช้กติกา "ตัวแทน" (stand-in-rules.ts) ทั้งชุด ให้ผลคงที่ · ของจริงที่มีแล้ว: ดาว/จำนวนผล → `pnpm try:harvest` · Stamina → `pnpm try:stamina` · การโต → `pnpm try:growth` · กระเป๋า → `pnpm try:backpack` (2 ตัวนี้ใช้ของจริงในสคริปต์นี้ด้วย) · ยังรอ #79
 *    สิ่งที่ลองได้จริงคือฝั่ง server: ระยะ, สิทธิ์แปลง, คูลดาวน์, ใช้ไอเทม, เขียน DB ใน Tx เดียว, รหัส ack
 */
import { and, eq } from "drizzle-orm";
import { BALANCE } from "../src/shared/balance-config.js";
import type { Facing } from "../src/shared/tilemap.js";
import { createMemoryDb } from "../src/server/db/memory-db.js";
import { farmTiles, inventoryItems, players, weatherDays } from "../src/server/db/schema/index.js";
import { createFarm, type FarmAction } from "../src/server/modules/farm/service.js";
import { standInFarmRules } from "../src/server/modules/farm/stand-in-rules.js";
import { loadMaps } from "../src/server/modules/movement/maps.js";
import { lastCutoff } from "../src/server/modules/world/clock.js";

const { db, close } = await createMemoryDb();
const maps = loadMaps(undefined, { includeDev: true });
const EPOCH = lastCutoff(Date.now());
const MIN = 60_000, H = 60 * MIN;
const farm = createFarm({ maps, rules: standInFarmRules(), world: { epoch: EPOCH, worldSeed: 1 } });
await db.insert(weatherDays).values([0, 1, 2].map((day) => ({ day, kind: "sunny" as const }))); // แดดทุกวัน ให้ผลคงที่

const [{ id: red }] = await db.insert(players).values({ name: "แดง" }).returning({ id: players.id });
const [{ id: black }] = await db.insert(players).values({ name: "ดำ" }).returning({ id: players.id });
console.log(`แจกแปลง: แดง → แปลง ${await farm.assignPlot(db, red, "dev-sandbox")} · ดำ → แปลง ${await farm.assignPlot(db, black, "dev-sandbox")}`);
await db.insert(inventoryItems).values([
  { playerId: red, container: "backpack", slot: 0, itemId: "seed.spring.fast", qty: BALANCE.starter.seedCount },
  { playerId: red, container: "backpack", slot: 1, itemId: "fertilizer.compost", qty: 1 },
]);
console.log(`กระเป๋าแดง: เมล็ด seed.spring.fast ×${BALANCE.starter.seedCount}, ปุ๋ยหมัก ×1\n`);

const DIR: Record<Facing, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const standFacing = (tx: number, ty: number, f: Facing = "up") =>
  ({ zone: "dev-sandbox", x: (tx - DIR[f][0]) * 32 + 16, y: (ty - DIR[f][1] + 1) * 32, facing: f });
let now = EPOCH + H;
let pass = 0, fail = 0;
async function step(label: string, expect: string, action: FarmAction, tx: number, ty: number, o: { itemId?: string; who?: number; body?: ReturnType<typeof standFacing>; dtMs?: number } = {}) {
  now += o.dtMs ?? 600;
  const got = await farm.act(db, action, { playerId: o.who ?? red, body: o.body ?? standFacing(tx, ty), tileX: tx, tileY: ty, itemId: o.itemId }, now)
    .then((r) => (r.harvested ? `ok (ได้ ${r.harvested.map((s) => `${s.itemId} ${s.star}★ ×${s.count}`).join(" + ")})` : "ok"), (e) => e.code ?? String(e));
  const ok = got.startsWith(expect);
  ok ? pass++ : fail++;
  console.log(`${ok ? "✅" : "❌"} ${label.padEnd(46)} → ${got}`);
}
const stamina = async () => (await db.select().from(players).where(eq(players.id, red)))[0]!.stamina;

await step("พรวนช่อง (2,6) ในแปลงตัวเอง", "ok", "till", 2, 6);
await step("พรวนช่อง (2,6) ซ้ำ", "farm.invalid_tile", "till", 2, 6);
await step("ส่งช่อง (2,4) แต่ยืนหน้าช่อง (2,6) (ไกลเกิน)", "farm.out_of_range", "till", 2, 4, { body: standFacing(2, 6) });
await step("พรวนนอกแปลง (9,10)", "farm.invalid_tile", "till", 9, 10);
await step("พรวนแปลงของดำ (14,10)", "farm.no_permission", "till", 14, 10);
await step("พรวน (3,6) ทันทีหลังทำพลาด (พลาดไม่ติดคูลดาวน์)", "ok", "till", 3, 6, { dtMs: 1 });
await step("  ...ซ้ำทันทีที่ (4,6) (คูลดาวน์ 0.5 วิ)", "farm.cooldown", "till", 4, 6, { dtMs: 100 });
console.log(`   Stamina แดง: ${await stamina()} / ${BALANCE.stamina.max} (พรวน ${BALANCE.stamina.cost.till} ต่อครั้ง)`);
await step("รดน้ำ (2,6)", "ok", "water", 2, 6);
await step("หว่านด้วยผัก (ไม่ใช่เมล็ด)", "farm.invalid_item", "plant", 2, 6, { itemId: "crop.spring.fast" });
await step("หว่านเมล็ดที่ไม่มีในกระเป๋า", "farm.no_item", "plant", 2, 6, { itemId: "seed.spring.long" });
await step("ใส่ปุ๋ยคอก (ยังไม่เปิดใน Demo)", "farm.invalid_item", "fertilize", 2, 6, { itemId: "fertilizer.manure" });
await step("ใส่ปุ๋ยหมักก่อนหว่าน", "ok", "fertilize", 2, 6, { itemId: "fertilizer.compost" });
await step("ใส่ปุ๋ยหมักซ้ำ (หมดถุงแล้วด้วย)", "farm.already_fertilized", "fertilize", 2, 6, { itemId: "fertilizer.compost" });
await step("หว่าน seed.spring.fast ที่ (2,6)", "ok", "plant", 2, 6, { itemId: "seed.spring.fast" });
await step("เก็บเกี่ยวทันที", "farm.not_ready", "harvest", 2, 6);
await step(`ผ่านไป ${BALANCE.crops.slots.fast.growRealMinutes} นาที → เก็บเกี่ยว`, "ok", "harvest", 2, 6, { dtMs: BALANCE.crops.slots.fast.growRealMinutes * MIN });
await step("หว่านที่ (3,6) โดยไม่รดน้ำ", "ok", "plant", 3, 6, { itemId: "seed.spring.fast" });
await step("  ...ผ่านไป 2 ชม. เก็บเกี่ยว (ดินแห้ง = ไม่โต)", "farm.not_ready", "harvest", 3, 6, { dtMs: 2 * H });

await db.update(players).set({ stamina: 1, staminaAt: new Date(now) }).where(eq(players.id, red));
await step("Stamina เหลือ 1 → พรวน (4,6)", "farm.not_enough_stamina", "till", 4, 6);

const bag = await db.select().from(inventoryItems).where(and(eq(inventoryItems.playerId, red), eq(inventoryItems.container, "backpack")));
const tiles = await db.select().from(farmTiles);
console.log(`\nกระเป๋าแดง: ${bag.map((r) => `[${r.slot}] ${r.itemId}${r.star ? ` ${r.star}★` : ""} ×${r.qty}`).join(" · ")}`);
console.log(`ช่องดินใน DB: ${tiles.map((t) => `(${t.tx},${t.ty}) ${t.cropId ?? "ดินเปล่า"}`).join(" · ")}`);
console.log(`\n${pass}/${pass + fail} ผ่าน`);
await close();
process.exit(fail ? 1 : 0);
