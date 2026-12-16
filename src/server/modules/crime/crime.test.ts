import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { BALANCE } from "../../../shared/balance-config.js";
import type { CastEnded, RaidAlert, RaidEnded, Swatted } from "../../../shared/protocol.js";
import { type Facing } from "../../../shared/tilemap.js";
import { absenceSummary } from "../../db/events.js";
import { createMemoryDb } from "../../db/memory-db.js";
import { accounts, farmTiles, groundItems, inventoryItems, players, staminaEvents, theftEvents, weatherDays } from "../../db/schema/index.js";
import { productiveStaminaLast24h, recordStaminaSpend } from "../../db/stamina.js";
import type { Database } from "../../db/types.js";
import { createFarm, type FarmAction } from "../farm/service.js";
import { standInFarmRules } from "../farm/stand-in-rules.js";
import { loadMaps } from "../movement/maps.js";
import { lastCutoff } from "../world/clock.js";
import { createGround } from "../inventory/ground.js";
import { acceptGuardContract, activeEmployersForGuard, cancelGuardContract, createGuardContract } from "../contracts/service.js";
import { createTheft, findTarget, type TheftBody } from "./service.js";

// dev-sandbox: แปลง "1" = ช่อง x 1–6, y 5–8 (โจร) · แปลง "2" = ช่อง x 13–18, y 9–11 (เหยื่อ)
const maps = loadMaps(undefined, { includeDev: true });
const TILE = 32;
const EPOCH = lastCutoff(Date.UTC(2026, 11, 10, 0, 0));
const MIN = 60_000, H = 60 * MIN;
const CAST = BALANCE.theft.castSecondsCrop * 1000;
const DIR: Record<Facing, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
/** ยืนให้ช่องตรงหน้า = (tx, ty) */
const facingTo = (tx: number, ty: number, facing: Facing = "up"): TheftBody => {
  const [dx, dy] = DIR[facing];
  return { zone: "dev-sandbox", x: (tx - dx) * TILE + TILE / 2, y: (ty - dy + 1) * TILE, facing };
};

let db: Database, close: () => Promise<void>;
let thief: number, victim: number, thief2: number;
let farm: ReturnType<typeof createFarm>;
let theft: ReturnType<typeof createTheft>;
let now: number;
let sent: { to: number; type: string; p: RaidAlert | RaidEnded | CastEnded | Swatted }[];
let ground: ReturnType<typeof createGround>;
let groundRemoved: number[] = [];
/** แทนเกณฑ์ Stamina ของโจร: เทสทั่วไป = ผ่านเสมอ · เทสเกณฑ์ #132 สลับเป็นตัวจริง */
let staminaGate: typeof productiveStaminaLast24h;
const slowed = new Map<number, number>();
const bodies = new Map<number, TheftBody | null>();

const code = (p: Promise<unknown>) => p.then(() => "ok", (e) => e.code ?? String(e));
const farmAct = (playerId: number, action: FarmAction, tx: number, ty: number, itemId?: string) => {
  now += BALANCE.actions.cooldownSeconds * 1000;
  return farm.act(db, action, { playerId, body: facingTo(tx, ty), tileX: tx, tileY: ty, itemId }, now);
};
/** เหยื่อปลูกผักช่องเร็วตามช่องที่ให้ แล้วเดินเวลาจนสุก */
async function ripe(cols: number[], row = 10, slot = 0) {
  await db.insert(inventoryItems).values({ playerId: victim, container: "backpack", slot, itemId: "seed.spring.fast", qty: cols.length });
  for (const x of cols) {
    await farmAct(victim, "till", x, row);
    await farmAct(victim, "water", x, row);
    await farmAct(victim, "plant", x, row, "seed.spring.fast");
  }
  now += BALANCE.crops.slots.fast.growRealMinutes * MIN + MIN;
}
const steal = (playerId: number, tx: number, ty = 10, body = facingTo(tx, ty)) => {
  now += BALANCE.actions.cooldownSeconds * 1000;
  bodies.set(playerId, body);
  return theft.start(db, { playerId, body, tileX: tx, tileY: ty }, now);
};
/** เดินเวลาแล้วรันงานที่ tick คืนมา (แทนคิวของห้อง) */
async function tickAt(t: number) {
  now = t;
  for (const j of theft.tick(now, (id) => bodies.get(id) ?? null)) await j.run(db);
}
const events = () => db.select().from(theftEvents).orderBy(theftEvents.id);
const bag = (p: number) => db.select().from(inventoryItems).where(and(eq(inventoryItems.playerId, p), eq(inventoryItems.container, "backpack")));
const stamina = async (p: number) => (await db.select().from(players).where(eq(players.id, p)))[0]!.stamina;
const tile = async (tx: number, ty: number) =>
  (await db.select().from(farmTiles).where(and(eq(farmTiles.zone, "dev-sandbox"), eq(farmTiles.tx, tx), eq(farmTiles.ty, ty))))[0];

beforeAll(async () => ({ db, close } = await createMemoryDb()));
afterAll(() => close());
beforeEach(async () => {
  await db.delete(players);
  await db.delete(accounts);
  [{ id: thief }] = await db.insert(players).values({ name: "โจร" }).returning({ id: players.id });
  [{ id: victim }] = await db.insert(players).values({ name: "เจ้าของ" }).returning({ id: players.id });
  [{ id: thief2 }] = await db.insert(players).values({ name: "โจรสอง" }).returning({ id: players.id });
  // บัญชีเก่าพอผ่านเกณฑ์ Q4 (อายุบัญชี ≥ antiAlt.minAccountAgeHours)
  const old = new Date(EPOCH - 24 * H);
  await db.insert(accounts).values([thief, victim, thief2].map((playerId, i) => ({ googleSub: `g${i}`, playerId, createdAt: old })));
  farm = createFarm({ maps, rules: standInFarmRules(), world: { epoch: EPOCH, worldSeed: 1 } });
  expect(await farm.assignPlot(db, thief, "dev-sandbox")).toBe("1");
  expect(await farm.assignPlot(db, victim, "dev-sandbox")).toBe("2");
  staminaGate = async () => BALANCE.antiAlt.minStaminaLast24h;
  sent = [];
  bodies.clear();
  slowed.clear();
  await db.delete(groundItems);
  groundRemoved = [];
  ground = createGround({ maps, farm, listener: { added() {}, removed: (id) => void groundRemoved.push(id) } });
  const map = maps.get("dev-sandbox")!;
  const STEP: Record<Facing, [number, number]> = { up: [0, -TILE], down: [0, TILE], left: [-TILE, 0], right: [TILE, 0] };
  theft = createTheft({
    maps, farm, ground,
    staminaUsedLast24h: (tx, id, at) => staminaGate(tx, id, at),
    binEpoch: EPOCH,
    rng: () => 0,
    guardEmployersOf: activeEmployersForGuard,
    notify: {
      raidAlert: (to, p) => sent.push({ to, type: "raidAlert", p }),
      raidEnded: (to, p) => sent.push({ to, type: "raidEnded", p }),
      castEnded: (to, p) => sent.push({ to, type: "castEnded", p }),
      swatted: (to, p) => sent.push({ to, type: "swatted", p }),
    },
    // ตัวละครในโลกแบบง่าย (ห้องจริงใช้ movement: ชนกำแพง/ประตู)
    world: {
      playerAt: (_zone, t, ex, from) => findTarget(map, bodies, t, ex, from),
      bodyOf: (id) => bodies.get(id) ?? null,
      knockback: (id, dir, n) => { const b = bodies.get(id); if (b) bodies.set(id, { ...b, x: b.x + STEP[dir][0] * n, y: b.y + STEP[dir][1] * n }); },
      slow: (id, _m, until) => void slowed.set(id, until),
    },
  });
  now = EPOCH + H;
  await db.delete(weatherDays);
  await db.insert(weatherDays).values([0, 1, 2, 3].map((day) => ({ day, kind: "sunny" as const })));
});

describe("ร่ายสำเร็จ", () => {
  it("เริ่มร่าย: หัก Stamina ทันที + เตือนเจ้าของโดยไม่บอกตัวโจร · ครบ 20 วิได้ทั้งต้น", async () => {
    await ripe([13, 14, 15, 16]);
    const { endsAt } = await steal(thief, 13);
    expect(endsAt).toBe(now + CAST);
    expect(await stamina(thief)).toBe(BALANCE.stamina.max - BALANCE.stamina.cost.stealCast);
    // ประวัติการใช้ Stamina (#75): ร่ายขโมยบันทึกตอนเริ่มร่าย ใช้นับเกณฑ์ Q4 ใน #132
    expect((await db.select().from(staminaEvents).where(eq(staminaEvents.playerId, thief))).map((r) => [r.action, r.amount, r.createdAt.getTime()]))
      .toEqual([["stealCast", BALANCE.stamina.cost.stealCast, now]]);
    expect(sent).toEqual([{ to: victim, type: "raidAlert", p: { zone: "dev-sandbox", plot: "2", tileX: 13, tileY: 10, endsAt } }]);

    await tickAt(endsAt - 1);
    expect(theft.isCasting(thief)).toBe(true); // ยังไม่ครบเวลา
    await tickAt(endsAt);
    expect(theft.isCasting(thief)).toBe(false);

    expect((await bag(thief)).map((r) => r.itemId)).toEqual(["crop.spring.fast"]);
    expect((await tile(13, 10))!.cropId).toBeNull(); // ผักหายจากแปลงเหยื่อ
    const ev = await events();
    expect(ev).toHaveLength(1); // 1 แถวต่อการร่าย 1 ครั้ง
    expect(ev[0]).toMatchObject({ thiefId: thief, victimId: victim, target: "crop", outcome: "success", itemId: "crop.spring.fast", qty: 1 });
    expect(ev[0]!.value).toBeGreaterThan(0);
    expect(sent.slice(1).map((s) => [s.to, s.type, (s.p as RaidEnded).outcome])).toEqual([
      [victim, "raidEnded", "success"],
      [thief, "castEnded", "success"],
    ]);
    // เจ้าของออฟไลน์อยู่ → เห็นใน Absence Summary ตอนกลับมา
    const sum = await absenceSummary(db, victim, new Date(EPOCH));
    expect(sum.theft.crop).toMatchObject({ times: 1, qty: 1 });
  });
});

describe("ขโมย Shipping Bin แบบร่าย (#128)", () => {
  const BIN_TX = 13, BIN_TY = 13;
  const binSteal = () => steal(thief, BIN_TX, BIN_TY, facingTo(BIN_TX, BIN_TY));

  it("สุ่มชิ้นแรก; ร่าย 45 วิได้ไม่เกิน 20% ของ Bin ต่อครั้งและบันทึก target shippingBin", async () => {
    await db.insert(inventoryItems).values([
      { playerId: victim, container: "shippingBin", itemId: "crop.spring.fast", qty: 10, star: 5, agedSeconds: 0, movedAt: new Date(now) },
      { playerId: victim, container: "shippingBin", itemId: "seed.spring.fast", qty: 4, star: null, agedSeconds: 0, movedAt: new Date(now) },
    ]);
    const { endsAt } = await binSteal();
    expect(endsAt).toBe(now + BALANCE.theft.castSecondsShippingBin * 1000);
    await tickAt(endsAt);
    const stolen = (await bag(thief)).find((r) => r.itemId === "crop.spring.fast");
    expect(stolen).toMatchObject({ qty: 2, star: 5 });
    const bin = await db.select().from(inventoryItems).where(and(eq(inventoryItems.playerId, victim), eq(inventoryItems.container, "shippingBin")));
    expect(bin.find((r) => r.itemId === "crop.spring.fast")).toMatchObject({ qty: 8 });
    expect((await events()).at(-1)).toMatchObject({ thiefId: thief, victimId: victim, target: "shippingBin", outcome: "success", itemId: "crop.spring.fast", qty: 2, star: 5 });
  });

  it("Bin หนึ่งใบขโมยสำเร็จได้แค่ 1 ครั้งต่อรอบตัด Bin", async () => {
    await db.insert(inventoryItems).values({ playerId: victim, container: "shippingBin", itemId: "crop.spring.fast", qty: 10, star: 3, agedSeconds: 0, movedAt: new Date(now) });
    await binSteal();
    await tickAt(now + BALANCE.theft.castSecondsShippingBin * 1000);
    now += BALANCE.actions.cooldownSeconds * 1000;
    bodies.set(thief, { zone: "dev-sandbox", x: 13.5 * 32, y: 14.5 * 32, level: 0, facing: "up" });
    expect(await code(binSteal())).toBe("crime.capped");
  });

  it("กระเป๋าเต็ม rollback ทั้งการร่าย ไม่ลบของจาก Bin และไม่บันทึก success", async () => {
    await db.insert(inventoryItems).values([
      { playerId: victim, container: "shippingBin", itemId: "crop.spring.fast", qty: 10, star: 3, agedSeconds: 0, movedAt: new Date(now) },
      ...Array.from({ length: 12 }, (_, slot) => ({ playerId: thief, container: "backpack" as const, slot, itemId: "seed.spring.fast", qty: 1, star: null, agedSeconds: 0 })),
    ]);
    await binSteal();
    await tickAt(now + BALANCE.theft.castSecondsShippingBin * 1000);
    expect((await events()).at(-1)?.outcome).toBe("backpackFull");
    expect(await db.select().from(inventoryItems).where(and(eq(inventoryItems.playerId, victim), eq(inventoryItems.container, "shippingBin")))).toMatchObject([{ qty: 10 }]);
  });

  it("โดนหวดครบ 3 ทีให้ของจาก Bin หล่นตามกติกาของขโมยผัก พร้อม reservation เจ้าของ", async () => {
    await db.insert(inventoryItems).values({ playerId: victim, container: "shippingBin", itemId: "crop.spring.fast", qty: 10, star: 5, agedSeconds: 0, movedAt: new Date(now) });
    await binSteal();
    await tickAt(now + BALANCE.theft.castSecondsShippingBin * 1000);
    now += BALANCE.actions.cooldownSeconds * 1000;
    const victimBody = { zone: "dev-sandbox", x: 13.5 * 32, y: 13.5 * 32, level: 0 as const, facing: "down" as const };
    bodies.set(thief, { zone: "dev-sandbox", x: 13.5 * 32, y: 14.5 * 32, level: 0, facing: "up" });
    const swat = (t: number) => theft.swat(db, { playerId: victim, body: victimBody, tileX: BIN_TX, tileY: 14 }, t);
    let r;
    for (let i = 0; i < BALANCE.theft.swat.hitsToDrop; i++) {
      bodies.set(thief, { zone: "dev-sandbox", x: 13.5 * 32, y: 14.5 * 32, level: 0, facing: "up" });
      r = await swat(now + 1_000 + i * BALANCE.actions.cooldownSeconds * 1000);
    }
    expect(r!.dropped).toEqual([{ itemId: "crop.spring.fast", star: 5, qty: 2 }]);
    expect(await bag(thief)).toEqual([]);
    expect(await db.select().from(groundItems)).toMatchObject([{ zone: "dev-sandbox", tx: 13, ty: 15, itemId: "crop.spring.fast", qty: 2, reservedFor: victim }]);
  });
});

describe("ยกเลิก", () => {
  it("ขยับห่างเป้าเกิน 1 ช่อง = ยกเลิก · Stamina ไม่คืน · ผักยังอยู่", async () => {
    await ripe([13, 14, 15, 16]);
    await steal(thief, 13);
    bodies.set(thief, facingTo(13, 10)); // ยังอยู่ที่เดิม
    await tickAt(now + 100);
    expect(theft.isCasting(thief)).toBe(true);
    bodies.set(thief, { ...facingTo(13, 10), y: 13 * TILE }); // ถอยลงไป 2 ช่อง
    await tickAt(now + 100);
    expect(theft.isCasting(thief)).toBe(false);
    expect((await events()).map((e) => e.outcome)).toEqual(["outOfRange"]);
    expect(await stamina(thief)).toBe(BALANCE.stamina.max - BALANCE.stamina.cost.stealCast);
    expect((await tile(13, 10))!.cropId).toBe("crop.spring.fast");
    expect(sent.at(-1)).toMatchObject({ to: thief, type: "castEnded", p: { outcome: "outOfRange" } });
  });

  it("ขยับในระยะ 1 ช่อง (ทแยงก็นับ 1) ยังร่ายต่อได้ · หลุดเน็ต/ออก = ยกเลิก", async () => {
    await ripe([13, 14, 15, 16]);
    await steal(thief, 13);
    bodies.set(thief, { ...facingTo(14, 10), facing: "left" }); // ยืนทแยงขวาล่าง
    await tickAt(now + 100);
    expect(theft.isCasting(thief)).toBe(true);
    bodies.set(thief, { ...facingTo(13, 10), away: true });
    await tickAt(now + 100);
    expect((await events()).map((e) => e.outcome)).toEqual(["outOfRange"]);
  });

  it("ปล่อยปุ่มเอง = cancelled · ไม่ได้ร่ายอยู่ = theft.no_cast", async () => {
    await ripe([13, 14, 15, 16]);
    await steal(thief, 13);
    await theft.cancel(db, thief, now);
    expect((await events()).map((e) => e.outcome)).toEqual(["cancelled"]);
    expect(await code(theft.cancel(db, thief, now))).toBe("crime.no_cast");
  });

  it("เจ้าของเก็บไปก่อนร่ายจบ = interrupted (ไม่ได้อะไร)", async () => {
    await ripe([13, 14, 15, 16]);
    await steal(thief, 13);
    await farmAct(victim, "harvest", 13, 10);
    await tickAt(now + CAST);
    expect((await events()).map((e) => e.outcome)).toEqual(["interrupted"]);
    expect(await bag(thief)).toEqual([]);
  });
});

describe("ตรวจก่อนเริ่มร่าย (ไม่หัก Stamina ไม่เตือนใคร)", () => {
  it("แปลงตัวเอง · ยังไม่สุก · ช่องว่าง · ไม่ใช่ช่องตรงหน้า · ร่ายซ้อน", async () => {
    await ripe([13, 14, 15, 16]);
    await db.insert(inventoryItems).values({ playerId: thief, container: "backpack", slot: 0, itemId: "seed.spring.fast", qty: 1 });
    await farmAct(thief, "till", 2, 6);
    expect(await code(steal(thief, 2, 6))).toBe("crime.own_plot");
    expect(await code(steal(thief, 17))).toBe("farm.invalid_tile"); // ยังไม่พรวน/ไม่มีพืช
    await farmAct(victim, "till", 18, 10);
    await db.insert(inventoryItems).values({ playerId: victim, container: "backpack", slot: 1, itemId: "seed.spring.fast", qty: 1 });
    await farmAct(victim, "water", 18, 10);
    await farmAct(victim, "plant", 18, 10, "seed.spring.fast");
    expect(await code(steal(thief, 18))).toBe("farm.not_ready");
    expect(await code(steal(thief, 13, 10, facingTo(13, 11)))).toBe("farm.out_of_range");
    expect(await stamina(thief)).toBe(BALANCE.stamina.max - BALANCE.stamina.cost.till); // พรวนแปลงตัวเองเท่านั้น
    expect(sent).toEqual([]);
    await steal(thief, 13);
    expect(await code(steal(thief, 14))).toBe("crime.casting");
  });

  it("บัญชีใหม่กว่าเกณฑ์กันไอดีรอง = theft.new_account (นับจากบัญชี ไม่ใช่ตัวละคร)", async () => {
    await ripe([13, 14, 15, 16]);
    await db.update(accounts).set({ createdAt: new Date(now - BALANCE.antiAlt.minAccountAgeHours * H + MIN) }).where(eq(accounts.playerId, thief));
    expect(await code(steal(thief, 13))).toBe("crime.new_account");
  });

  it("ฟาร์มมีเกราะ = theft.shielded", async () => {
    await ripe([13, 14, 15, 16]);
    await db.update(players).set({ shieldUntil: new Date(now + H) }).where(eq(players.id, victim));
    expect(await code(steal(thief, 13))).toBe("crime.shielded");
  });
});

describe("เพดาน 25% ต่อฟาร์มต่อ 24 ชม. (ปัดลง · นับรวมโจรทุกคน)", () => {
  it("สุก 3 ต้น = ขโมยไม่ได้เลย · สุก 4 ต้น = ได้ 1 ต้น แล้วเต็ม", async () => {
    await ripe([13, 14, 15]);
    expect(await code(steal(thief, 13))).toBe("crime.capped");
    await ripe([16]);
    const { endsAt } = await steal(thief, 13);
    await tickAt(endsAt);
    expect(await code(steal(thief, 14))).toBe("crime.capped");
    expect(await code(steal(thief2, 14))).toBe("crime.capped"); // โจรคนอื่นก็ไม่ได้
  });

  it("โจร 2 คนเริ่มร่ายพร้อมกัน: คนแรกได้ · คนหลัง blocked ตอนจบ", async () => {
    await ripe([13, 14, 15, 16]);
    await steal(thief, 13);
    await steal(thief2, 14);
    await tickAt(now + CAST);
    expect((await events()).map((e) => [e.thiefId, e.outcome])).toEqual([[thief, "success"], [thief2, "blocked"]]);
    expect(sent.filter((s) => s.to === thief2 && s.type === "castEnded")).toEqual([{ to: thief2, type: "castEnded", p: { outcome: "blocked" } }]);
  });

  it("พ้น 24 ชม. ขโมยได้อีก", async () => {
    await ripe([13, 14, 15, 16]);
    const { endsAt } = await steal(thief, 13);
    await tickAt(endsAt);
    await ripe([17]); // สุก 4 + โดนไป 1 = ⌊1.25⌋ = 1 → เต็มแล้ว
    expect(await code(steal(thief, 14))).toBe("crime.capped");
    now = endsAt + BALANCE.theft.farmDamageCapWindowHours * H;
    expect(await code(steal(thief, 14))).toBe("ok");
  });
});

describe("หวดไล่ (D3) + ของหล่น", () => {
  /** เจ้าของยืนใต้โจร (โจรยืนที่ (x,11) หน้าผัก (x,10)) แล้วหันขึ้นหวด */
  const swat = (hitter: number, x = 13, y = 11, t?: number) => {
    if (t == null) now += BALANCE.actions.cooldownSeconds * 1000; else now = t;
    const body = facingTo(x, y);
    bodies.set(hitter, body);
    return theft.swat(db, { playerId: hitter, body, tileX: x, tileY: y }, now);
  };
  const SW = BALANCE.theft.swat;

  it("หวดช่องว่าง = crime.no_target ไม่หัก Stamina · กำลังร่ายอยู่หวดไม่ได้", async () => {
    expect(await code(swat(victim))).toBe("crime.no_target");
    expect(await stamina(victim)).toBeNull(); // ยังไม่เคยใช้ = เต็ม
    await ripe([13, 14, 15, 16]);
    await steal(thief, 13);
    bodies.set(thief2, facingTo(13, 12));
    expect(await code(theft.swat(db, { playerId: thief, body: facingTo(13, 10), tileX: 13, tileY: 10 }, (now += 600)))).toBe("crime.casting");
  });

  it("หวดโจรที่กำลังร่าย: ตัดร่าย + กระเด็นไปทางที่หัน 1 ช่อง + ช้า 2 วิ + หัก Stamina คนตี", async () => {
    await ripe([13, 14, 15, 16]);
    await steal(thief, 13);
    const before = bodies.get(thief)!;
    const r = await swat(victim);
    expect(r.cut).toBe(true);
    expect((await events()).map((e) => e.outcome)).toEqual(["interrupted"]);
    expect(bodies.get(thief)!.y).toBe(before.y - SW.knockbackTiles * TILE);
    expect(slowed.get(thief)).toBe(now + SW.slowSeconds * 1000);
    expect(await stamina(victim)).toBe(BALANCE.stamina.max - BALANCE.stamina.cost.till * 4 - BALANCE.stamina.cost.water * 4 - BALANCE.stamina.cost.swat);
    expect(sent.at(-1)).toEqual({ to: thief, type: "swatted", p: { slowUntil: now + SW.slowSeconds * 1000, dropped: false } });
  });

  it("เพิ่งโดนหวด = อมตะ 0.5 วิ (คนอื่นตีซ้ำไม่ได้ ไม่หัก Stamina)", async () => {
    bodies.set(thief, facingTo(13, 10));
    await swat(victim);
    bodies.set(thief, facingTo(13, 10)); // ยืนที่เดิม
    expect(await code(swat(thief2, 13, 11, now + SW.hitImmunitySeconds * 1000 - 1))).toBe("crime.target_immune");
    expect(await stamina(thief2)).toBeNull();
    expect(await code(swat(thief2, 13, 11, now + 1))).toBe("ok");
  });

  it("หวดพร้อมกัน 2 คน (คนละคิว): ผ่านคนเดียว อีกคน target_immune · กระเด็นครั้งเดียว · หัก Stamina คนเดียว", async () => {
    const start = facingTo(13, 10);
    bodies.set(thief, { ...start });
    const t = (now += 1_000);
    const res = await Promise.all([victim, thief2].map((p) => code(theft.swat(db, { playerId: p, body: facingTo(13, 11), tileX: 13, tileY: 11 }, t))));
    expect(res.sort()).toEqual(["crime.target_immune", "ok"]);
    expect(bodies.get(thief)!.y).toBe(start.y - SW.knockbackTiles * TILE);
    const spent = [await stamina(victim), await stamina(thief2)].filter((s) => s != null);
    expect(spent).toEqual([BALANCE.stamina.max - BALANCE.stamina.cost.swat]);
  });

  it("ของหล่นดาวไม่เกินที่ขโมยไป (กันไอดีรองขโมย 1★ แล้วให้ไอดีหลักหวดเอา 5★ ของตัวเอง — Q4)", async () => {
    await db.insert(inventoryItems).values({ playerId: thief, container: "backpack", slot: 5, itemId: "crop.spring.fast", qty: 1, star: 5 });
    await ripe([13, 14, 15, 16]);
    const { endsAt } = await steal(thief, 13);
    await tickAt(endsAt); // ได้ 4★
    // โจรขายผักที่ขโมยไปแล้ว เหลือแต่ 5★ ของตัวเอง → หวดครบ 3 ทีไม่มีอะไรหล่น
    const stolen = (await bag(thief)).find((r) => r.star === 4)!;
    await db.delete(inventoryItems).where(eq(inventoryItems.id, stolen.id));
    expect((await hit3(1_000)).dropped).toEqual([]);
    expect((await bag(thief)).map((r) => r.star)).toEqual([5]);
  });

  /** โจรขโมยสำเร็จ 1 ต้น แล้วยืนที่ (13,11) */
  async function stolenOne() {
    await ripe([13, 14, 15, 16]);
    const { endsAt } = await steal(thief, 13);
    await tickAt(endsAt);
    expect((await bag(thief)).map((r) => r.itemId)).toEqual(["crop.spring.fast"]);
  }
  const hit3 = async (gapMs: number) => {
    let r;
    for (let i = 0; i < SW.hitsToDrop; i++) { bodies.set(thief, facingTo(13, 10)); r = await swat(victim, 13, 11, now + gapMs); }
    return r!;
  };

  it("เจ้าของหวดครบ 3 ทีใน 10 วิ = ผักที่ขโมยไปหล่นลงพื้นตรงที่โจรยืน (เจ้าของเก็บได้คนเดียว 60 วิ)", async () => {
    await stolenOne();
    const r = await hit3(1_000);
    expect(r.dropped).toEqual([{ itemId: "crop.spring.fast", star: 4, qty: 1 }]);
    expect(await bag(thief)).toEqual([]);
    const g = await db.select().from(groundItems);
    expect(g).toHaveLength(1);
    expect(g[0]).toMatchObject({ zone: "dev-sandbox", tx: 13, ty: 10, itemId: "crop.spring.fast", qty: 1, star: 4, reservedFor: victim });
    expect(g[0]!.reservedUntil!.getTime()).toBe(now + BALANCE.theft.dropOwnerOnlyPickupSeconds * 1000);
    expect((await events()).find((e) => e.outcome === "success")!.recoveredQty).toBe(1);
    expect(sent.at(-1)).toMatchObject({ to: thief, type: "swatted", p: { dropped: true } });
    // หวดต่อไม่หล่นซ้ำ (เอาคืนไปแล้ว)
    expect((await hit3(1_000)).dropped).toEqual([]);
  });

  it("3 ทีแต่ห่างกันเกิน 10 วิ = ไม่หล่น · คนอื่น (ไม่ใช่เจ้าของฟาร์ม) หวดครบ 3 ที = ไม่หล่น", async () => {
    await stolenOne();
    expect((await hit3(SW.hitsWindowSeconds * 1000 / 2 + 1)).dropped).toEqual([]);
    let r;
    for (let i = 0; i < SW.hitsToDrop; i++) { bodies.set(thief, facingTo(13, 10)); r = await swat(thief2, 13, 11, now + 1_000); }
    expect(r!.dropped).toEqual([]);
    expect(await bag(thief)).toHaveLength(1);
  });

  it("ของบนพื้น: คนอื่นเก็บไม่ได้ใน 60 วิ · เจ้าของเก็บได้ · หมดเวลาแล้วใครก็เก็บได้", async () => {
    await stolenOne();
    await hit3(1_000);
    const t0 = now;
    const pick = (who: number, t: number) => ground.pickup(db, { playerId: who, body: facingTo(13, 10), tileX: 13, tileY: 10 }, t);
    expect(await code(pick(thief2, t0 + 1_000))).toBe("inventory.reserved");
    expect(await code(pick(thief, t0 + BALANCE.theft.dropOwnerOnlyPickupSeconds * 1000 - 1))).toBe("inventory.reserved");
    expect(await code(pick(victim, t0 + 2_000))).toBe("ok");
    expect((await bag(victim)).filter((r) => r.itemId === "crop.spring.fast")).toHaveLength(1);
    expect(await code(pick(victim, t0 + 3_000))).toBe("inventory.nothing_here");
    // หล่นอีกรอบ แล้วรอเกิน 60 วิ → โจรเก็บคืนได้
    await stolenAgain();
    await hit3(1_000);
    expect(await code(pick(thief, now + BALANCE.theft.dropOwnerOnlyPickupSeconds * 1000))).toBe("ok");
  });
  it("ของบนพื้นไม่มีใครเก็บ หายเมื่อครบ 5 นาที (เก็บไม่ได้ · ล้างออกจาก DB + แจ้งห้อง)", async () => {
    await stolenOne();
    await hit3(1_000);
    const t0 = now, life = BALANCE.theft.groundDespawnSeconds * 1000;
    const [g] = await db.select().from(groundItems);
    const pick = (t: number) => ground.pickup(db, { playerId: thief2, body: facingTo(13, 10), tileX: 13, tileY: 10 }, t);
    expect(await ground.sweep(db, t0 + life - 1)).toBe(0);
    expect(await ground.list(db, t0 + life - 1)).toHaveLength(1);
    expect(await code(pick(t0 + life))).toBe("inventory.nothing_here");
    expect(await ground.list(db, t0 + life)).toHaveLength(0);
    expect(await ground.sweep(db, t0 + life)).toBe(1);
    expect(groundRemoved).toEqual([g!.id]);
    expect(await db.select().from(groundItems)).toEqual([]);
  });

  async function stolenAgain() {
    now += BALANCE.theft.farmDamageCapWindowHours * H;
    await ripe([17], 10, 8);
    const { endsAt } = await steal(thief, 14);
    await tickAt(endsAt);
  }

  it("ร่ายครบเวลาพอดีกับโดนหวด: tick จองไปแล้ว → หวดไม่ตัดร่าย ได้ผลเดียว (success)", async () => {
    await ripe([13, 14, 15, 16]);
    const { endsAt } = await steal(thief, 13);
    now = endsAt;
    const jobs = theft.tick(now, (id) => bodies.get(id) ?? null); // จองแล้ว ยังไม่รัน
    expect(jobs).toHaveLength(1);
    const r = await swat(victim, 13, 11, now + 1);
    for (const j of jobs) await j.run(db);
    expect(r.cut).toBe(false);
    expect((await events()).map((e) => e.outcome)).toEqual(["success"]);
    expect(sent.filter((x) => x.type === "castEnded")).toHaveLength(1);
  });
});

describe("ชั้นสูง-ต่ำ (แมปมีสะพาน)", () => {
  const bridge = maps.get("dev-bridge")!;
  const on = (tx: number, level: 0 | 1, facing: Facing = "right"): TheftBody => ({ zone: "dev-bridge", x: (tx + 0.5) * TILE, y: 5 * TILE, level, facing });
  it("หวดข้ามชั้นไม่ได้ · ชั้นเดียวกันได้ · คนยืนบนบันไดโดนได้จากทั้งสองชั้น", () => {
    const hit = (from: TheftBody, target: TheftBody, tx: number) => findTarget(bridge, [[1, from], [2, target]], { tx, ty: 4 }, 1, from);
    expect(hit(on(5, 0), on(6, 1), 6)).toBeNull();
    expect(hit(on(5, 1), on(6, 1), 6)).toBe(2);
    expect(hit(on(1, 0), on(2, 1), 2)).toBe(2);
  });
  it("ของบนสะพานเก็บจากใต้สะพานไม่ได้ คนบนสะพานเก็บได้", async () => {
    await db.insert(groundItems).values({ zone: "dev-bridge", tx: 6, ty: 4, level: 1, itemId: "crop.spring.fast", qty: 1, star: 1, createdAt: new Date(now), agedAt: new Date(now) });
    const pick = (body: TheftBody) => ground.pickup(db, { playerId: thief, body, tileX: 6, tileY: 4 }, now);
    expect(await code(pick(on(5, 0)))).toBe("inventory.nothing_here");
    expect((await pick(on(5, 1))).qty).toBe(1);
  });
});

describe("เกณฑ์ Stamina ผลิตจริงของโจร (#132)", () => {
  const { minStaminaLast24h: MIN_STAMINA } = BALANCE.antiAlt;
  const worked = (action: Parameters<typeof recordStaminaSpend>[1]["action"], amount: number, at = now) =>
    recordStaminaSpend(db, { playerId: thief, action, amount, at: new Date(at) });
  beforeEach(() => { staminaGate = productiveStaminaLast24h; });

  it("บัญชีเก่าพอแต่ทำงานไม่ถึง = new_account · ไม่หัก Stamina ไม่เตือนเจ้าของ · ครบพอดี = ขโมยได้", async () => {
    await ripe([13, 14, 15, 16]);
    await worked("water", MIN_STAMINA - 2);
    expect(await code(steal(thief, 13))).toBe("crime.new_account");
    expect(await stamina(thief)).toBeNull();
    expect(sent).toEqual([]);
    await worked("till", 2);
    expect(await code(steal(thief, 13))).toBe("ok");
  });

  it("ร่ายขโมยและหวดไม่นับ · พรวน/รด/ตัดไม้/ทุบหินนับ", async () => {
    await ripe([13, 14, 15, 16]);
    await worked("stealCast", 60);
    await worked("swat", 60);
    expect(await code(steal(thief, 13))).toBe("crime.new_account");
    for (const a of ["till", "water", "chop", "mine"] as const) await worked(a, MIN_STAMINA / 4);
    expect(await code(steal(thief, 13))).toBe("ok");
  });

  it("งานที่ทำไว้เกิน 24 ชม. หมดอายุ · งานของคนอื่นไม่นับให้", async () => {
    await ripe([13, 14, 15, 16]);
    await worked("water", MIN_STAMINA, now - 25 * H);
    await recordStaminaSpend(db, { playerId: thief2, action: "water", amount: MIN_STAMINA, at: new Date(now) });
    expect(await code(steal(thief, 13))).toBe("crime.new_account");
    expect(await code(steal(thief2, 13))).toBe("ok");
  });

  it("ได้ผักจากการขโมยไม่ได้แต้มงานผลิต", async () => {
    await ripe([13, 14, 15, 16]);
    await worked("water", MIN_STAMINA);
    await steal(thief, 13);
    await tickAt(now + BALANCE.theft.castSecondsCrop * 1000);
    expect((await db.select().from(theftEvents)).map((e) => e.outcome)).toEqual(["success"]);
    expect(await productiveStaminaLast24h(db, thief, now)).toBe(MIN_STAMINA);
  });
});

describe("บอดี้การ์ดมีสัญญาจ้าง F1 ทำของโจรหล่นได้ (#133)", () => {
  const SW = BALANCE.theft.swat;
  const swat = (who: number, tx = 13, ty = 11, t = (now += 600)) => {
    now = t;
    return theft.swat(db, { playerId: who, body: facingTo(tx, ty), tileX: tx, tileY: ty }, t);
  };

  it("บอดี้การ์ดที่มีสัญญา active หวดครบ 3 ที → ของหล่นและจองให้เจ้าของฟาร์ม 60 วิ (บอดี้การ์ดเก็บไม่ได้)", async () => {
    await ripe([13, 14, 15, 16]);
    const { endsAt } = await steal(thief, 13);
    await tickAt(endsAt);

    const c = await createGuardContract(db, { employerId: victim, guardId: thief2, wage: 0, durationSeconds: 300 }, now);
    await acceptGuardContract(db, { contractId: c.id, guardId: thief2 }, now);

    let r;
    for (let i = 0; i < SW.hitsToDrop; i++) {
      bodies.set(thief, facingTo(13, 10));
      r = await swat(thief2, 13, 11, now + 1_000);
    }
    expect(r!.dropped).toEqual([{ itemId: "crop.spring.fast", star: 4, qty: 1 }]);
    expect(await bag(thief)).toEqual([]);

    const [g] = await db.select().from(groundItems);
    expect(g).toMatchObject({ itemId: "crop.spring.fast", qty: 1, star: 4, reservedFor: victim });

    const pick = (who: number) => ground.pickup(db, { playerId: who, body: facingTo(13, 10), tileX: 13, tileY: 10 }, now + 1_000);
    expect(await code(pick(thief2))).toBe("inventory.reserved");
    expect(await code(pick(victim))).toBe("ok");
  });

  it("นับ hits รวมกันระหว่างเจ้าของฟาร์มกับบอดี้การ์ดที่มีสัญญา (เจ้าของ 1 + บอดี้การ์ด 2 = 3 ที → ของหล่น)", async () => {
    await ripe([13, 14, 15, 16]);
    const { endsAt } = await steal(thief, 13);
    await tickAt(endsAt);

    const c = await createGuardContract(db, { employerId: victim, guardId: thief2, wage: 0, durationSeconds: 300 }, now);
    await acceptGuardContract(db, { contractId: c.id, guardId: thief2 }, now);

    bodies.set(thief, facingTo(13, 10));
    expect((await swat(victim, 13, 11, now + 1_000)).dropped).toEqual([]);
    bodies.set(thief, facingTo(13, 10));
    expect((await swat(thief2, 13, 11, now + 1_000)).dropped).toEqual([]);
    bodies.set(thief, facingTo(13, 10));
    const r3 = await swat(thief2, 13, 11, now + 1_000);
    expect(r3.dropped).toEqual([{ itemId: "crop.spring.fast", star: 4, qty: 1 }]);

    const [g] = await db.select().from(groundItems);
    expect(g).toMatchObject({ reservedFor: victim });
  });

  it("สัญญาหมดอายุหรือถูกยกเลิก → บอดี้การ์ดหมดสิทธิ์ทันที หวดครบ 3 ทีของไม่หล่น", async () => {
    await ripe([13, 14, 15, 16]);
    const { endsAt } = await steal(thief, 13);
    await tickAt(endsAt);

    const c = await createGuardContract(db, { employerId: victim, guardId: thief2, wage: 0, durationSeconds: 60 }, now);
    await acceptGuardContract(db, { contractId: c.id, guardId: thief2 }, now);

    // กรณี 1: สัญญาถูกยกเลิก → หมดสิทธิ์ทันที
    await cancelGuardContract(db, { contractId: c.id, actorId: victim }, now);
    for (let i = 0; i < SW.hitsToDrop; i++) {
      bodies.set(thief, facingTo(13, 10));
      expect((await swat(thief2, 13, 11, now + 1_000)).dropped).toEqual([]);
    }
    expect(await bag(thief)).toHaveLength(1);

    // กรณี 2: สัญญาใหม่หมดอายุ → หมดสิทธิ์ทันที
    const c2 = await createGuardContract(db, { employerId: victim, guardId: thief2, wage: 0, durationSeconds: 60 }, now);
    await acceptGuardContract(db, { contractId: c2.id, guardId: thief2 }, now);
    now += 61_000;
    for (let i = 0; i < SW.hitsToDrop; i++) {
      bodies.set(thief, facingTo(13, 10));
      expect((await swat(thief2, 13, 11, now + 1_000)).dropped).toEqual([]);
    }
    expect(await bag(thief)).toHaveLength(1);
  });
});
