/**
 * ลองหวดไล่โจร + ของหล่น + เก็บของบนพื้น (#83 ส่วน 2) — `pnpm try:swat`
 * DB ในหน่วยความจำ + แมป dev-sandbox + ระบบเดินจริง (กระเด็นชนรั้ว/ประตูจริง) · จำลองเวลาไปข้างหน้า
 * ⚠️ การหัก Stamina/การโต/ดาว/กระเป๋า ใช้กติกาตัวแทน (stand-in-rules.ts) ให้ผลคงที่
 */
import { eq } from "drizzle-orm";
import { BALANCE } from "../src/shared/balance-config.js";
import { standingTile, type Facing } from "../src/shared/tilemap.js";
import { createMemoryDb } from "../src/server/db/memory-db.js";
import { accounts, groundItems, inventoryItems, players, theftEvents, weatherDays } from "../src/server/db/schema/index.js";
import { productiveStaminaLast24h, recordStaminaSpend } from "../src/server/db/stamina.js";
import { createTheft, findTarget } from "../src/server/modules/crime/service.js";
import { acceptGuardContract, activeEmployersForGuard, cancelGuardContract, createGuardContract } from "../src/server/modules/contracts/service.js";
import { createFarm, type FarmAction } from "../src/server/modules/farm/service.js";
import { standInFarmRules } from "../src/server/modules/farm/stand-in-rules.js";
import { createGround } from "../src/server/modules/inventory/ground.js";
import { loadMaps } from "../src/server/modules/movement/maps.js";
import { createMovement } from "../src/server/modules/movement/service.js";
import { lastCutoff } from "../src/server/modules/world/clock.js";

const { db, close } = await createMemoryDb();
const maps = loadMaps(undefined, { includeDev: true });
const map = maps.get("dev-sandbox")!;
const EPOCH = lastCutoff(Date.now());
const MIN = 60_000, H = 60 * MIN;
let now = EPOCH + H;
await db.insert(weatherDays).values([0, 1, 2].map((day) => ({ day, kind: "sunny" as const })));

const add = async (name: string, i: number) => {
  const [{ id }] = await db.insert(players).values({ name }).returning({ id: players.id });
  await db.insert(accounts).values({ googleSub: `try-swat-${i}`, playerId: id, createdAt: new Date(now - 48 * H) });
  return id;
};
const red = await add("แดง", 1), white = await add("ขาว", 2), black = await add("ดำ", 3);
await recordStaminaSpend(db, { playerId: red, action: "water", amount: BALANCE.antiAlt.minStaminaLast24h, at: new Date(now) }); // แดงทำงานครบเกณฑ์แล้ว (ลองตัวเกณฑ์ใน try:theft)
const name = new Map([[red, "แดง"], [white, "ขาว"], [black, "ดำ"]]);

const farm = createFarm({ maps, rules: standInFarmRules(), world: { epoch: EPOCH, worldSeed: 1 } });
await farm.assignPlot(db, red, "dev-sandbox");
await farm.assignPlot(db, white, "dev-sandbox");

// ตัวละครเดินบนระบบเดินจริง (ค่าเดิน/hitbox = ค่าทดสอบเดียวกับ movement.test)
const movement = createMovement(maps, { speedTilesPerSec: 4, hitbox: { w: 20, h: 12 } }, { zone: "dev-sandbox", spawn: "start" });
type Body = { zone: string; x: number; y: number; facing: Facing; moving: boolean; away: boolean };
const bodies = new Map<number, Body>();
for (const id of [red, white, black]) {
  const b: Body = { zone: "", x: 0, y: 0, facing: "up", moving: false, away: false };
  movement.spawn(b, `p${id}`);
  bodies.set(id, b);
}
/** ยืนใต้ช่อง (tx,ty) หันขึ้น → ช่องตรงหน้า = (tx,ty) */
const stand = (id: number, tx: number, ty: number) => Object.assign(bodies.get(id)!, { zone: "dev-sandbox", x: tx * 32 + 16, y: (ty + 2) * 32, facing: "up" as Facing });
const tileOf = (id: number) => { const t = standingTile(map, bodies.get(id)!); return `(${t.tx},${t.ty})`; };

const inbox: string[] = [];
const ground = createGround({ maps, farm, listener: { added: (r) => inbox.push(`🧺 ของตกพื้นช่อง (${r.tx},${r.ty}): ${r.itemId} ${r.star}★ ×${r.qty} · เจ้าของเก็บได้คนเดียว ${BALANCE.theft.dropOwnerOnlyPickupSeconds} วิ`), removed: () => {} } });
const theft = createTheft({
  maps, farm, ground,
  staminaUsedLast24h: productiveStaminaLast24h, // ตัวเดียวกับ server (#132)
  guardEmployersOf: activeEmployersForGuard,
  notify: {
    raidAlert: (to, p) => inbox.push(`📣 ถึง${name.get(to)}: มีคนกำลังขโมยช่อง (${p.tileX},${p.tileY})`),
    raidEnded: (to, p) => inbox.push(`📣 ถึง${name.get(to)}: การขโมยจบ → ${p.outcome}`),
    castEnded: (to, p) => inbox.push(`📨 ถึง${name.get(to)}: ร่ายจบ → ${p.outcome}`),
    swatted: (to, p) => inbox.push(`💥 ถึง${name.get(to)}: โดนหวด! เดินช้า ${(p.slowUntil - now) / 1000} วิ${p.dropped ? " · ของหล่น!" : ""}`),
  },
  world: {
    playerAt: (_zone, t, exclude, from) => findTarget(map, bodies, t, exclude, from),
    bodyOf: (id) => bodies.get(id) ?? null,
    knockback: (id, dir, tiles) => void movement.knockback(`p${id}`, dir, tiles),
    slow: (id, mult, until) => movement.slow(`p${id}`, mult, until),
  },
});

const farmAct = (who: number, a: FarmAction, tx: number, ty: number, itemId?: string) => {
  stand(who, tx, ty);
  return farm.act(db, a, { playerId: who, body: bodies.get(who)!, tileX: tx, tileY: ty, itemId }, (now += 600));
};
const tiles: [number, number][] = [[13, 10], [14, 10], [15, 10], [16, 10], [17, 10], [18, 10], [13, 11], [14, 11]];
await db.insert(inventoryItems).values({ playerId: white, container: "backpack", slot: 0, itemId: "seed.spring.fast", qty: tiles.length });
for (const [x, y] of tiles) { await farmAct(white, "till", x, y); await farmAct(white, "water", x, y); await farmAct(white, "plant", x, y, "seed.spring.fast"); }
now += BALANCE.crops.slots.fast.growRealMinutes * MIN + MIN;

const code = (p: Promise<unknown>) => p.then(() => "ok", (e) => e.code ?? String(e));
const steal = (tx: number) => { stand(red, tx, 10); now += 600; return code(theft.start(db, { playerId: red, body: bodies.get(red)!, tileX: tx, tileY: 10 }, now)); };
/** `who` เดินไปยืนใต้แดง หันขึ้น แล้วหวด */
const swat = async (who: number, gapMs: number) => {
  const r = standingTile(map, bodies.get(red)!);
  stand(who, r.tx, r.ty);
  now += gapMs;
  try { return await theft.swat(db, { playerId: who, body: bodies.get(who)!, tileX: r.tx, tileY: r.ty }, now); } catch (e) { return (e as { code?: string }).code ?? String(e); }
};
const stamina = async (id: number) => (await db.select().from(players).where(eq(players.id, id)))[0]!.stamina ?? BALANCE.stamina.max;
const bag = async (id: number) => (await db.select().from(inventoryItems).where(eq(inventoryItems.playerId, id))).filter((r) => r.itemId.startsWith("crop.")).map((r) => `${r.itemId} ${r.star}★×${r.qty}`);
/** `who` ยืนใต้ช่องของบนพื้น หันขึ้น แล้วกดเก็บ */
const pickup = (who: number, tx: number, ty: number) => { stand(who, tx, ty); now += 600; return code(ground.pickup(db, { playerId: who, body: bodies.get(who)!, tileX: tx, tileY: ty }, now)); };

let pass = 0, fail = 0;
const check = (label: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  ok ? pass++ : fail++;
  console.log(`${ok ? "✅" : "❌"} ${label.padEnd(50)} ${typeof got === "string" ? got : JSON.stringify(got)}${ok ? "" : `   (ควรได้ ${JSON.stringify(want)})`}`);
  for (const m of inbox.splice(0)) console.log(`      ${m}`);
};
const SW = BALANCE.theft.swat;
const CAST = BALANCE.theft.castSecondsCrop * 1000;

console.log(`ขาวมีผักสุก 8 ต้น (ขโมยได้ 2) · หวด 1 ที: Stamina −${BALANCE.stamina.cost.swat}, กระเด็น ${SW.knockbackTiles} ช่อง, ช้า ${SW.slowMultiplier * 100}% ${SW.slowSeconds} วิ, อมตะ ${SW.hitImmunitySeconds} วิ · ${SW.hitsToDrop} ทีใน ${SW.hitsWindowSeconds} วิ = ของหล่น\n`);

stand(white, 10, 3);
const stW0 = await stamina(white);
check("1) ขาวหวดช่องที่ไม่มีใครยืน", await code(theft.swat(db, { playerId: white, body: bodies.get(white)!, tileX: 10, tileY: 3 }, (now += 600))), "crime.no_target");
check("   ...ไม่เสีย Stamina", await stamina(white), stW0);
check("2) แดงเริ่มร่ายขโมยช่อง (15,10)", await steal(15), "ok");
const before = tileOf(red);
const s1 = await swat(white, 600);
check("3) ขาวหวดแดงระหว่างร่าย → ร่ายขาด", typeof s1 === "object" && s1.cut, true);
check("4) แดงกระเด็นไปตามทิศที่ขาวหัน (ขึ้น) 1 ช่อง", `${before} → ${tileOf(red)}`, `${before} → (15,10)`);
check("5) Stamina ขาวหัก", `${stW0} → ${await stamina(white)}`, `${stW0} → ${stW0 - BALANCE.stamina.cost.swat}`);
check("6) ดำหวดแดงซ้ำใน 0.1 วิ → แดงยังอมตะ", await swat(black, 100), "crime.target_immune");

now += SW.hitsWindowSeconds * 1000; // พ้นช่วงนับ ไม่ให้ทีแรกนับรวม
check("7) แดงขโมยช่อง (16,10) ใหม่", await steal(16), "ok");
now += CAST;
for (const j of theft.tick(now, (id) => bodies.get(id) ?? null)) await j.run(db);
check("   ...ครบ 20 วิ แดงได้ผัก", await bag(red), ["crop.spring.fast 4★×1"]);
await swat(black, 1000); await swat(black, 1000);
const b3 = await swat(black, 1000);
check("8) ดำ (ไม่ใช่เจ้าของฟาร์ม) หวดแดงครบ 3 ที", typeof b3 === "object" && b3.dropped, []);
check("   ...ของไม่หล่น (ไม่ใช่ของที่ขโมยจากดำ)", await bag(red), ["crop.spring.fast 4★×1"]);
await swat(white, 1000); await swat(white, 1000);
const w3 = await swat(white, 1000);
check(`9) ขาวหวดแดงครบ ${SW.hitsToDrop} ทีใน ${SW.hitsWindowSeconds} วิ → ของหล่น`, typeof w3 === "object" && w3.dropped.map((d) => `${d.itemId}×${d.qty}`), ["crop.spring.fast×1"]);
check("   ...กระเป๋าแดงไม่เหลือผักที่ขโมย", await bag(red), []);
const [g] = await db.select().from(groundItems);
check(`10) ของอยู่บนพื้นช่องที่แดงยืน`, `(${g!.tx},${g!.ty})`, tileOf(red));
check("11) ดำรีบเก็บ (เจ้าของจองอยู่ 60 วิ)", await pickup(black, g!.tx, g!.ty), "inventory.reserved");
check("12) แดงจะเก็บคืนเองก็ไม่ได้", await pickup(red, g!.tx, g!.ty), "inventory.reserved");
const bagW = await bag(white);
check("13) ขาวเก็บคืน", await pickup(white, g!.tx, g!.ty), "ok");
check("   ...ผักกลับเข้ากระเป๋าขาว (+1 แถว)", (await bag(white)).length - bagW.length, 1);
check("14) ช่องนั้นไม่เหลือของแล้ว", await pickup(white, g!.tx, g!.ty), "inventory.nothing_here");
const ev = (await db.select().from(theftEvents)).filter((e) => e.outcome === "success");
check("15) บันทึกว่าเอาคืนแล้ว (recovered/qty)", ev.map((e) => `${e.recoveredQty}/${e.qty}`), ["1/1"]);
await swat(white, 1000); await swat(white, 1000);
const again = await swat(white, 1000);
check("16) หวดครบ 3 ทีอีกรอบ → ไม่มีอะไรหล่นซ้ำ", typeof again === "object" && again.dropped, []);

now += SW.hitsWindowSeconds * 1000;
check("17) แดงขโมยช่อง (17,10) (ต้นที่ 2 — ยังไม่เต็มเพดาน)", await steal(17), "ok");
now += CAST;
for (const j of theft.tick(now, (id) => bodies.get(id) ?? null)) await j.run(db);
await swat(white, 1000); await swat(white, 1000); await swat(white, 1000);
const [g2] = await db.select().from(groundItems);
const life = BALANCE.theft.groundDespawnSeconds * 1000;
now = g2!.createdAt.getTime() + life;
check(`18) ไม่มีใครเก็บ ${BALANCE.theft.groundDespawnSeconds / 60} นาที → ของหายจากพื้น`, await pickup(black, g2!.tx, g2!.ty), "inventory.nothing_here");
check("   ...ห้องล้างแถวออกจาก DB", await ground.sweep(db, now), 1);

// ทดสอบบอดี้การ์ดมีสัญญาจ้าง F1 (#133): ขาวจ้างดำ 5 นาที → นับ hits รวมกัน + จองของให้ขาว
now += BALANCE.theft.farmDamageCapWindowHours * H + SW.hitsWindowSeconds * 1000;
await recordStaminaSpend(db, { playerId: red, action: "water", amount: BALANCE.antiAlt.minStaminaLast24h, at: new Date(now) });
await db.update(players).set({ stamina: BALANCE.stamina.max, staminaAt: new Date(now) }).where(eq(players.id, white));
await db.update(players).set({ stamina: BALANCE.stamina.max, staminaAt: new Date(now) }).where(eq(players.id, black));
const contract = await createGuardContract(db, { employerId: white, guardId: black, wage: 0, durationSeconds: 300 }, now);
await acceptGuardContract(db, { contractId: contract.id, guardId: black }, now);
check("19) แดงขโมยช่อง (18,10) (หลังพ้น 24 ชม.)", await steal(18), "ok");
now += CAST;
for (const j of theft.tick(now, (id) => bodies.get(id) ?? null)) await j.run(db);
await swat(white, 1000);
await swat(black, 1000);
const guardDrop = await swat(black, 1000);
check("20) ขาว 1 ที + ดำ (บอดี้การ์ดมีสัญญา) 2 ที → ของหล่น", typeof guardDrop === "object" && guardDrop.dropped.map((d) => `${d.itemId}×${d.qty}`), ["crop.spring.fast×1"]);
const [g3] = await db.select().from(groundItems);
check("   ...บอดี้การ์ดเก็บเองไม่ได้ (จองให้ขาว)", await pickup(black, g3!.tx, g3!.ty), "inventory.reserved");
check("   ...ขาว (เจ้าของฟาร์ม) เก็บคืนได้", await pickup(white, g3!.tx, g3!.ty), "ok");
await cancelGuardContract(db, { contractId: contract.id, actorId: white }, now);

console.log(`\nผล: ${fail ? "ไม่ผ่าน" : "ผ่าน"} ${pass}/${pass + fail}`);
await close();
process.exit(fail ? 1 : 0);
