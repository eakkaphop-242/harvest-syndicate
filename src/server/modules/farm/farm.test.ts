import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { BALANCE } from "../../../shared/balance-config.js";
import type { Facing } from "../../../shared/tilemap.js";
import { createMemoryDb } from "../../db/memory-db.js";
import { farmPlots, farmTiles, inventoryItems, players, staminaEvents, weatherDays } from "../../db/schema/index.js";
import { productiveStaminaLast24h } from "../../db/stamina.js";
import type { Database } from "../../db/types.js";
import { loadMaps } from "../movement/maps.js";
import { lastCutoff, REAL_DAY_MS } from "../world/clock.js";
import { mergeWetIntervals, plotState } from "../../../shared/crop-growth.js";
import { canFertilize } from "../../../shared/fertilizer.js";
import { addToBackpack, backpackSlots } from "../../../shared/inventory.js";
import { rollHarvest } from "../../../shared/crop-harvest.js";
import { spend } from "../../../shared/stamina.js";
import { createFarm, type FarmAction } from "./service.js";
import { standInFarmRules } from "./stand-in-rules.js";

// dev-sandbox: แปลง "1" = ช่อง x 1–6, y 5–8 · แปลง "2" = ช่อง x 13–18, y 9–11
const maps = loadMaps(undefined, { includeDev: true });
const TILE = 32;
const EPOCH = lastCutoff(Date.UTC(2026, 11, 10, 0, 0));
const MIN = 60_000, H = 60 * MIN;
const DIR: Record<Facing, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
/** ยืนให้ช่องตรงหน้า = (tx, ty) */
const facingTo = (tx: number, ty: number, facing: Facing = "up") => {
  const [dx, dy] = DIR[facing];
  return { zone: "dev-sandbox", x: (tx - dx) * TILE + TILE / 2, y: (ty - dy + 1) * TILE, facing };
};

let db: Database, close: () => Promise<void>;
let me: number, other: number;
let rules: ReturnType<typeof standInFarmRules>;
let farm: ReturnType<typeof createFarm>;
let now: number;

const act = (action: FarmAction, tx: number, ty: number, o: { itemId?: string; playerId?: number; body?: ReturnType<typeof facingTo> } = {}) => {
  now += BALANCE.actions.cooldownSeconds * 1000; // เว้นคูลดาวน์ทุกครั้ง (ยกเว้นเทสคูลดาวน์)
  return farm.act(db, action, { playerId: o.playerId ?? me, body: o.body ?? facingTo(tx, ty), tileX: tx, tileY: ty, itemId: o.itemId }, now);
};
const code = (p: Promise<unknown>) => p.then(() => "ok", (e) => e.code ?? String(e));
const tile = async (tx: number, ty: number) =>
  (await db.select().from(farmTiles).where(and(eq(farmTiles.zone, "dev-sandbox"), eq(farmTiles.tx, tx), eq(farmTiles.ty, ty))))[0];
const backpack = (p = me) => db.select().from(inventoryItems).where(and(eq(inventoryItems.playerId, p), eq(inventoryItems.container, "backpack")));
const stamina = async (p = me) => (await db.select().from(players).where(eq(players.id, p)))[0]!.stamina;

beforeAll(async () => ({ db, close } = await createMemoryDb()));
afterAll(() => close());
beforeEach(async () => {
  await db.delete(players);
  [{ id: me }] = await db.insert(players).values({ name: "แดง" }).returning({ id: players.id });
  [{ id: other }] = await db.insert(players).values({ name: "ดำ" }).returning({ id: players.id });
  rules = standInFarmRules();
  farm = createFarm({ maps, rules, world: { epoch: EPOCH, worldSeed: 1 } });
  expect(await farm.assignPlot(db, me, "dev-sandbox")).toBe("1");
  expect(await farm.assignPlot(db, other, "dev-sandbox")).toBe("2");
  now = EPOCH + H;
  // อากาศ: แดดทุกวัน (ไม่ให้ฝนสุ่มมาทำให้ดินชุ่ม)
  await db.delete(weatherDays);
  await db.insert(weatherDays).values([0, 1, 2, 3].map((day) => ({ day, kind: "sunny" as const })));
});

describe("แจกแปลง", () => {
  it("มีแปลงแล้วได้แปลงเดิม · แปลงเต็ม = null", async () => {
    expect(await farm.assignPlot(db, me, "dev-sandbox")).toBe("1");
    const [{ id: third }] = await db.insert(players).values({ name: "เขียว" }).returning({ id: players.id });
    expect(await farm.assignPlot(db, third, "dev-sandbox")).toBeNull();
  });
});

describe("ตรวจก่อนลงมือ", () => {
  it("ช่องที่ไม่ใช่ตรงหน้า → farm.out_of_range", async () => {
    expect(await code(act("till", 3, 6, { body: facingTo(3, 7) }))).toBe("farm.out_of_range");
    expect(await code(act("till", 3, 6, { body: facingTo(3, 6, "down") }))).toBe("ok"); // หันลงก็ได้ ถ้าช่องตรงหน้าคือช่องนั้น
  });

  it("ช่องนอกแปลง → farm.invalid_tile · แปลงคนอื่น → farm.no_permission", async () => {
    expect(await code(act("till", 9, 10))).toBe("farm.invalid_tile");
    expect(await code(act("till", 14, 10))).toBe("farm.no_permission");
    expect(await code(act("till", 14, 10, { playerId: other }))).toBe("ok");
  });

  it("คูลดาวน์ 0.5 วิ ใช้ร่วมทุก Action · ทำพลาดไม่นับคูลดาวน์", async () => {
    await act("till", 2, 6);
    const tooSoon = farm.act(db, "till", { playerId: me, body: facingTo(3, 6), tileX: 3, tileY: 6 }, now + 100);
    expect(await code(tooSoon)).toBe("farm.cooldown");
    expect(await code(farm.act(db, "till", { playerId: me, body: facingTo(3, 6), tileX: 3, tileY: 6 }, now + 500))).toBe("ok");
    // พลาด (ช่องเดิมพรวนแล้ว) แล้วทำอย่างอื่นต่อทันทีได้
    expect(await code(farm.act(db, "till", { playerId: me, body: facingTo(3, 6), tileX: 3, tileY: 6 }, now + 1000))).toBe("farm.invalid_tile");
    expect(await code(farm.act(db, "water", { playerId: me, body: facingTo(3, 6), tileX: 3, tileY: 6 }, now + 1001))).toBe("ok");
  });
});

describe("พรวน / รดน้ำ", () => {
  it("พรวนหัก Stamina ตาม BALANCE · พรวนซ้ำไม่ได้", async () => {
    await act("till", 2, 6);
    expect(await stamina()).toBe(BALANCE.stamina.max - BALANCE.stamina.cost.till);
    expect(await tile(2, 6)).toMatchObject({ ownerId: me, cropId: null });
    expect(await code(act("till", 2, 6))).toBe("farm.invalid_tile");
  });

  it("รดน้ำ: ดินยังไม่พรวน → farm.invalid_tile · รดช่องที่ยืนอยู่ได้", async () => {
    expect(await code(act("water", 2, 6))).toBe("farm.invalid_tile");
    await act("till", 2, 6);
    const standOn = { zone: "dev-sandbox", x: 2 * TILE + 16, y: 7 * TILE, facing: "up" as const }; // ยืนที่ (2,6)
    expect(await code(act("water", 2, 6, { body: standOn }))).toBe("ok");
    expect(await code(act("till", 2, 6, { body: standOn }))).toBe("farm.out_of_range"); // Action อื่นใช้ช่องที่ยืนไม่ได้
    expect((await tile(2, 6))!.waterings).toEqual([now - BALANCE.actions.cooldownSeconds * 1000]);
  });

  it("Stamina ไม่พอ → farm.not_enough_stamina และช่องไม่เปลี่ยน", async () => {
    await db.update(players).set({ stamina: 1, staminaAt: new Date(now) }).where(eq(players.id, me));
    expect(await code(act("till", 2, 6))).toBe("farm.not_enough_stamina");
    expect(await tile(2, 6)).toBeUndefined();
  });
});

describe("หว่าน / ปุ๋ย / เก็บเกี่ยว", () => {
  const give = (itemId: string, qty: number, slot = 0) => db.insert(inventoryItems).values({ playerId: me, container: "backpack", slot, itemId, qty });

  it("หว่าน: ไม่ใช่เมล็ด → invalid_item · ไม่มีเมล็ด → no_item · มี → ใช้ 1 เมล็ด", async () => {
    await act("till", 2, 6);
    expect(await code(act("plant", 2, 6, { itemId: "crop.spring.fast" }))).toBe("farm.invalid_item");
    expect(await code(act("plant", 2, 6, { itemId: "seed.spring.fast" }))).toBe("farm.no_item");
    await give("seed.spring.fast", 2);
    expect(await code(act("plant", 2, 6, { itemId: "seed.spring.fast" }))).toBe("ok");
    expect((await backpack())[0]).toMatchObject({ itemId: "seed.spring.fast", qty: 1 });
    expect(await tile(2, 6)).toMatchObject({ cropId: "crop.spring.fast" });
    expect(await code(act("plant", 2, 6, { itemId: "seed.spring.fast" }))).toBe("farm.invalid_tile"); // มีพืชแล้ว
  });

  it("ปุ๋ย: Demo เปิดแค่ compost · ใส่ซ้ำไม่ได้ · ใช้ปุ๋ย 1 ถุง", async () => {
    await give("fertilizer.compost", 1);
    expect(await code(act("fertilize", 2, 6, { itemId: "fertilizer.compost" }))).toBe("farm.invalid_tile"); // ยังไม่พรวน
    await act("till", 2, 6);
    expect(await code(act("fertilize", 2, 6, { itemId: "fertilizer.manure" }))).toBe("farm.invalid_item");
    expect(await code(act("fertilize", 2, 6, { itemId: "fertilizer.compost" }))).toBe("ok");
    expect(await backpack()).toEqual([]);
    expect(await code(act("fertilize", 2, 6, { itemId: "fertilizer.compost" }))).toBe("farm.already_fertilized");
  });

  it("เก็บเกี่ยว: ยังไม่สุก → not_ready · รดครบ → ได้ของเข้ากระเป๋า ช่องกลับเป็นดินว่าง", async () => {
    await give("seed.spring.fast", 1);
    await act("till", 2, 6);
    await act("water", 2, 6);
    await act("plant", 2, 6, { itemId: "seed.spring.fast" });
    expect(await code(act("harvest", 2, 6))).toBe("farm.not_ready");
    now += BALANCE.crops.slots.fast.growRealMinutes * MIN;
    expect(await code(act("harvest", 2, 6))).toBe("ok");
    expect(rules.calls.rollHarvest.at(-1)).toEqual(["fast", true, "none", 0]);
    expect(await backpack()).toEqual([expect.objectContaining({ itemId: "crop.spring.fast", qty: 1, star: 4, slot: 0 })]);
    expect(await tile(2, 6)).toMatchObject({ cropId: null, plantedAt: null, fertilizer: null });
  });

  it("ไม่รดน้ำ = ไม่โต · ฝน (weather_days) นับเป็นดินชุ่มทั้งวันจริง แต่ไม่ครอบตั้งแต่หว่าน = รดไม่ครบ", async () => {
    await give("seed.spring.fast", 1);
    await act("till", 2, 6);
    await act("plant", 2, 6, { itemId: "seed.spring.fast" });
    now += 6 * H;
    expect(await code(act("harvest", 2, 6))).toBe("farm.not_ready");
    await db.update(weatherDays).set({ kind: "rain" }).where(eq(weatherDays.day, 1));
    now = EPOCH + REAL_DAY_MS + H; // วันจริงที่ 1 ฝนตกมาแล้ว 1 ชม.
    expect(await code(act("harvest", 2, 6))).toBe("ok");
    expect(rules.calls.rollHarvest.at(-1)?.[1]).toBe(false);
    expect((await backpack())[0]).toMatchObject({ star: 1 });
  });

  it("พืชเก็บซ้ำ: เก็บแล้วต้นยังอยู่ นับรอบใหม่จากเวลาเก็บ", async () => {
    await give("seed.spring.regrow", 1);
    await act("till", 2, 6);
    await act("water", 2, 6); // รดก่อนหว่าน → ชุ่มตั้งแต่เริ่มรอบ (รดหลังหว่านไม่เกินผ่อนผันก็ได้)
    await act("plant", 2, 6, { itemId: "seed.spring.regrow" });
    for (let i = 0; i < 3; i++) { await act("water", 2, 6); now += 23 * H; }
    expect(await code(act("harvest", 2, 6))).toBe("ok");
    const t = await tile(2, 6);
    expect(t).toMatchObject({ cropId: "crop.spring.regrow", harvestCount: 1 });
    expect(t!.lastHarvestAt!.getTime()).toBe(now);
    expect(await code(act("harvest", 2, 6))).toBe("farm.not_ready");
    // ดาวทีละผล: 1 ผล 4★ + ที่เหลือ 3★ → แยก 2 กองตามดาว
    const bag = (await backpack()).sort((x, y) => x.slot! - y.slot!);
    expect(bag.map((r) => [r.star, r.qty])).toEqual([[3, BALANCE.crops.slots.regrow.yieldPerHarvest - 1], [4, 1]]);
  });

  it("กระเป๋าเต็ม → farm.backpack_full และไม่มีอะไรเปลี่ยน (Tx ยกเลิกทั้งก้อน)", async () => {
    await give("seed.spring.fast", 1, 0);
    for (let s = 1; s < BALANCE.storage.backpack.startSlots; s++) await give("fertilizer.compost", 1, s);
    await act("till", 2, 6);
    await act("water", 2, 6);
    await act("plant", 2, 6, { itemId: "seed.spring.fast" }); // ช่อง 0 ว่าง → ใส่ปุ๋ยเพื่อให้เต็ม
    await give("fertilizer.compost", 1, 0);
    now += BALANCE.crops.slots.fast.growRealMinutes * MIN;
    const before = { tile: await tile(2, 6), bag: (await backpack()).length };
    expect(await code(act("harvest", 2, 6))).toBe("farm.backpack_full");
    expect(await tile(2, 6)).toEqual(before.tile);
    expect((await backpack()).length).toBe(before.bag);
  });
});

describe("ฤดู (#51)", () => {
  const SEASON = BALANCE.calendar.monthsPerSeason * REAL_DAY_MS, WITHER = BALANCE.crops.seasonChangeGraceRealHours * H;
  const give = (itemId: string, qty = 1) => db.insert(inventoryItems).values({ playerId: me, container: "backpack", slot: 0, itemId, qty });
  beforeEach(() => db.insert(weatherDays).values([4, 5].map((day) => ({ day, kind: "sunny" as const }))));

  it("หว่านเมล็ดผิดฤดู → wrong_season ไม่เสียเมล็ด · ขึ้นฤดูใหม่แล้วหว่านได้", async () => {
    await give("seed.summer.fast");
    await act("till", 2, 6);
    expect(await code(act("plant", 2, 6, { itemId: "seed.summer.fast" }))).toBe("farm.wrong_season");
    expect(await backpack()).toHaveLength(1);
    now = EPOCH + SEASON;
    expect(await code(act("plant", 2, 6, { itemId: "seed.summer.fast" }))).toBe("ok");
  });

  it("ผักสุกค้างแปลง: เก็บได้ในช่วงผ่อนผัน · ครบแล้วเหี่ยว ไม่นับเป็นต้นสุก", async () => {
    await give("seed.spring.fast", 2);
    for (const x of [2, 3]) { await act("till", x, 6); await act("water", x, 6); await act("plant", x, 6, { itemId: "seed.spring.fast" }); }
    now = EPOCH + SEASON + WITHER - 2000;
    expect(await code(act("harvest", 2, 6))).toBe("ok");
    expect(await db.transaction((tx) => farm.readyCountTx(tx, me, now))).toBe(1);
    now = EPOCH + SEASON + WITHER;
    expect(await db.transaction((tx) => farm.readyCountTx(tx, me, now))).toBe(0);
  });

  it("เก็บกวาดต้นเหี่ยว: ได้ผักเน่า · ไม่เสีย Stamina ไม่ได้แต้ม · ดินยังพรวน ปลูกต่อได้ · กระเป๋าเต็ม = ไม่มีอะไรเปลี่ยน", async () => {
    await give("seed.spring.long", 2);
    for (const x of [2, 3]) { await act("till", x, 6); await act("plant", x, 6, { itemId: "seed.spring.long" }); }
    now = EPOCH + SEASON + WITHER;
    const st = await stamina(), calls = rules.calls.rollHarvest.length;
    for (const x of [2, 3]) expect(await act("harvest", x, 6)).toEqual({ harvested: [expect.objectContaining({ rotten: true, count: BALANCE.crops.witheredRottenPerPlant })] });
    expect(await backpack()).toEqual([expect.objectContaining({ itemId: "crop.spring.long", rotten: true, qty: 2 * BALANCE.crops.witheredRottenPerPlant })]); // รวมกองเดียว
    expect(await stamina()).toBe(st);
    expect(await productiveStaminaLast24h(db, me, now)).toBe(0);
    expect(rules.calls.rollHarvest.length).toBe(calls); // ไม่ใช่การเก็บเกี่ยว
    expect(await tile(2, 6)).toMatchObject({ cropId: null, plantedAt: null });
    await db.insert(inventoryItems).values({ playerId: me, container: "backpack", slot: 5, itemId: "seed.summer.fast", qty: 1 });
    expect(await code(act("plant", 2, 6, { itemId: "seed.summer.fast" }))).toBe("ok");
  });

  it("เก็บกวาดต้นเหี่ยวตอนกระเป๋าเต็ม → backpack_full ต้นยังอยู่", async () => {
    await give("seed.spring.long");
    await act("till", 2, 6);
    await act("plant", 2, 6, { itemId: "seed.spring.long" });
    for (let slot = 0; slot < BALANCE.storage.backpack.startSlots; slot++) await db.insert(inventoryItems).values({ playerId: me, container: "backpack", slot, itemId: "tool.hoe.wood", qty: 1 });
    now = EPOCH + SEASON + WITHER;
    expect(await code(act("harvest", 2, 6))).toBe("farm.backpack_full");
    expect((await tile(2, 6))!.cropId).toBe("crop.spring.long");
  });
});

describe("Stamina ฟื้น lazy + ประวัติการใช้ (#75)", () => {
  const log = () => db.select().from(staminaEvents).where(eq(staminaEvents.playerId, me)).orderBy(staminaEvents.id);

  it("ทุกครั้งที่หักสำเร็จมีแถวประวัติ: Action · จำนวนตาม BALANCE · เวลาของ server", async () => {
    await act("till", 2, 6);
    const tillAt = now;
    await act("water", 2, 6);
    const rows = await log();
    expect(rows.map((r) => [r.action, r.amount, r.createdAt.getTime()])).toEqual([
      ["till", BALANCE.stamina.cost.till, tillAt],
      ["water", BALANCE.stamina.cost.water, now],
    ]);
  });

  it("ไม่พอ / ทำพลาดก่อนหัก = ไม่มีแถวประวัติ", async () => {
    await act("till", 2, 6);
    expect(await code(act("till", 2, 6))).toBe("farm.invalid_tile"); // ช่องพรวนแล้ว — ไม่ถึงขั้นหัก
    await db.update(players).set({ stamina: 1, staminaAt: new Date(now) }).where(eq(players.id, me));
    expect(await code(act("till", 3, 6))).toBe("farm.not_enough_stamina");
    expect(await log()).toHaveLength(1);
  });

  it("ใช้กติกาจริง: หลอดฟื้นเองตามเวลาที่ผ่านไป แล้วค่อยหัก", async () => {
    const real = createFarm({ maps, rules: { ...standInFarmRules(), spend }, world: { epoch: EPOCH, worldSeed: 1 } });
    await db.update(players).set({ stamina: 0, staminaAt: new Date(now) }).where(eq(players.id, me));
    const till = (t: number, tx: number) => real.act(db, "till", { playerId: me, body: facingTo(tx, 6), tileX: tx, tileY: 6 }, t);
    await expect(till(now + 1000, 2)).rejects.toMatchObject({ code: "farm.not_enough_stamina" }); // 1 วิยังไม่ถึง
    await till(now + H, 3); // 1 ชม. = ฟื้น regenPerRealHour แล้วหัก till
    expect(await stamina()).toBe(BALANCE.stamina.regenPerRealHour - BALANCE.stamina.cost.till);
    expect((await log()).map((r) => r.action)).toEqual(["till"]);
  });
});

describe("แต้มงานผลิต (มติรดน้ำซ้ำ 2026-12-14)", () => {
  const points = () => productiveStaminaLast24h(db, me, now);
  const W = BALANCE.stamina.cost.water, T = BALANCE.stamina.cost.till;
  const { plant: P, harvest: HV } = BALANCE.antiAlt.productivePoints;
  const seeds = (qty: number) => db.insert(inventoryItems).values({ playerId: me, container: "backpack", slot: 0, itemId: "seed.spring.fast", qty });

  it("รดช่องที่ยังเปียก: หัก Stamina ปกติแต่ไม่ได้แต้ม · แห้งแล้วรดใหม่ = ได้แต้ม", async () => {
    await act("till", 2, 6);
    await act("water", 2, 6);
    const wateredAt = now, before = (await stamina())!;
    for (let i = 0; i < 5; i++) await act("water", 2, 6);
    expect(await stamina()).toBe(before - 5 * W);
    expect(await points()).toBe(T + W);
    const last = now;
    now = last + BALANCE.crops.soilWetRealHours * H - BALANCE.actions.cooldownSeconds * 1000; // act() บวกคูลดาวน์ → รดตอนแห้งพอดี
    await act("water", 2, 6);
    expect(now).toBeGreaterThan(wateredAt);
    expect(await points()).toBe(W); // ของเดิมหมดอายุ เหลือครั้งใหม่
  });

  it("วันฝนตก: รดไม่ได้แต้ม แต่ปลูกและเก็บเกี่ยวได้แต้ม (ไม่เสีย Stamina)", async () => {
    await db.update(weatherDays).set({ kind: "rain" }).where(eq(weatherDays.day, 0));
    await seeds(1);
    await act("till", 2, 6);
    await act("water", 2, 6);
    expect(await points()).toBe(T);
    const st = await stamina();
    await act("plant", 2, 6, { itemId: "seed.spring.fast" });
    expect(await points()).toBe(T + P);
    now += BALANCE.crops.slots.fast.growRealMinutes * MIN;
    await act("harvest", 2, 6);
    expect(await points()).toBe(T + P + HV);
    expect(await stamina()).toBe(st);
  });

  it("ปลูก/เก็บที่ไม่สำเร็จไม่ได้แต้ม", async () => {
    await act("till", 2, 6);
    expect(await code(act("plant", 2, 6, { itemId: "seed.spring.fast" }))).toBe("farm.no_item");
    expect(await code(act("harvest", 2, 6))).toBe("farm.invalid_tile");
    expect(await points()).toBe(T);
  });

  it("ผู้เล่นใหม่ปลูกเมล็ดเริ่มต้นจนเก็บครบ = ผ่านเกณฑ์", async () => {
    const n = BALANCE.starter.seedCount, tiles = Array.from({ length: n }, (_, i) => [1 + (i % 6), 5 + Math.floor(i / 6)] as const);
    await seeds(n);
    for (const [x, y] of tiles) { await act("till", x, y); await act("water", x, y); await act("plant", x, y, { itemId: "seed.spring.fast" }); }
    expect(await points()).toBeLessThan(BALANCE.antiAlt.minStaminaLast24h);
    now += BALANCE.crops.slots.fast.growRealMinutes * MIN;
    for (const [x, y] of tiles) await act("harvest", x, y);
    expect(await points()).toBeGreaterThanOrEqual(BALANCE.antiAlt.minStaminaLast24h);
  });
});

describe("กติกาชุดจริงของ server", () => {
  it("กติกาชุดที่ server ใช้จริง: พรวน → หว่าน → รด → เก็บเกี่ยว ครบรอบ", async () => {
    const { farmRules } = await import("./index.js");
    const f = createFarm({ maps, rules: farmRules, world: { epoch: EPOCH, worldSeed: 1 }, rng: () => 0.99 });
    await db.insert(inventoryItems).values({ playerId: me, container: "backpack", slot: 0, itemId: "seed.spring.fast", qty: 1 });
    const go = (a: FarmAction, t: number, itemId?: string) => f.act(db, a, { playerId: me, body: facingTo(2, 6), tileX: 2, tileY: 6, itemId }, t);
    await go("till", now);
    await go("plant", now + 1000, "seed.spring.fast");
    await go("water", now + 2000);
    const r = await go("harvest", now + 2000 + BALANCE.crops.slots.fast.growRealMinutes * MIN);
    expect(r.harvested).toEqual([expect.objectContaining({ itemId: "crop.spring.fast", rotten: false, count: 1 })]);
    expect(await backpack()).toEqual([expect.objectContaining({ itemId: "crop.spring.fast", qty: 1, slot: 0 })]);
  });

  it("farmRules ใช้ฟังก์ชันจริงจาก shared ทุกตัว", async () => {
    const { farmRules } = await import("./index.js"); // ตัวที่ getFarm() ใช้จริง
    expect(farmRules).toEqual({ spend, rollHarvest, plotState, mergeWetIntervals, addToBackpack, backpackSlots, canFertilize });
  });
});

describe("ปุ๋ย (#79)", () => {
  const FAST = "crop.spring.fast", PER = BALANCE.crops.fertilizer.compost.rottenPerBag;
  const put = (slot: number, qty: number, o: Partial<typeof inventoryItems.$inferInsert> = {}) =>
    db.insert(inventoryItems).values({ playerId: me, container: "backpack", slot, itemId: FAST, star: 1, qty, rotten: true, agedAt: new Date(now), ...o });
  const make = (bags: number) => code(farm.makeCompost(db, me, bags, now));
  const bag = async () => (await backpack()).sort((a, b) => a.slot! - b.slot!).map((r) => [r.slot, r.itemId, r.qty]);

  it("ใส่หลังหว่านไม่ได้ ปุ๋ยไม่หาย · เก็บเกี่ยวแล้วรอบใหม่ใส่ได้อีก · ปุ๋ยหมักทำให้สุกเร็วขึ้นจริง", async () => {
    await put(0, 2, { itemId: "seed.spring.fast", star: null, rotten: false });
    await put(1, 3, { itemId: "fertilizer.compost", star: null, rotten: false });
    const feed = (x: number) => code(act("fertilize", x, 6, { itemId: "fertilizer.compost" }));
    for (const x of [2, 3]) { await act("till", x, 6); await act("water", x, 6); }
    expect(await feed(2)).toBe("ok");
    for (const x of [2, 3]) await act("plant", x, 6, { itemId: "seed.spring.fast" });
    expect(await feed(3)).toBe("farm.invalid_tile");
    expect(await bag()).toEqual([[1, "fertilizer.compost", 2]]);
    now += BALANCE.crops.slots.fast.growRealMinutes * MIN * BALANCE.crops.fertilizer.compost.growTimeMultiplier;
    expect(await code(act("harvest", 3, 6))).toBe("farm.not_ready");
    expect(await code(act("harvest", 2, 6))).toBe("ok");
    expect(await feed(2)).toBe("ok");
  });

  it("ทำปุ๋ย: รวมผักเน่าทุกชนิด/ดาว ใช้กองเล็กก่อน · ไม่เสีย Stamina ไม่ได้แต้มงานผลิต", async () => {
    await put(0, 5);
    await put(1, 1, { itemId: "crop.spring.long", star: 4 });
    await put(2, 9, { rotten: false });
    expect(await make(2)).toBe("ok");
    expect(await bag()).toEqual([[0, FAST, 6 - 2 * PER], [1, "fertilizer.compost", 2], [2, FAST, 9]]);
    expect(await stamina()).toBeNull();
    expect(await productiveStaminaLast24h(db, me, now)).toBe(0);
  });

  it("ผักอายุครบเวลาเน่าใช้ได้แม้ยังไม่ติดป้าย · ผักสด/เมล็ดเก่าไม่โดน", async () => {
    const ROT = BALANCE.spoilage.rotRealHours * H;
    await put(0, PER, { rotten: false, agedAt: new Date(now - ROT) });
    await put(1, 9, { rotten: false, agedAt: new Date(now - ROT + 1000) });
    await put(2, 9, { itemId: "seed.spring.fast", star: null, rotten: false, agedAt: new Date(now - 9 * ROT) });
    expect(await make(2)).toBe("inventory.not_enough_rotten");
    expect(await make(1)).toBe("ok");
    expect(await bag()).toEqual([[0, "fertilizer.compost", 1], [1, FAST, 9], [2, "seed.spring.fast", 9]]);
  });

  it("ผักเน่าไม่พอ / ไม่มีช่องใส่ถุงปุ๋ย → ไม่มีอะไรเปลี่ยน · ของคนอื่นไม่นับ", async () => {
    await put(0, PER - 1);
    await put(0, 30, { playerId: other });
    expect(await make(1)).toBe("inventory.not_enough_rotten");
    await db.update(inventoryItems).set({ qty: PER + 1 }).where(eq(inventoryItems.playerId, me));
    for (let s = 1; s < BALANCE.storage.backpack.startSlots; s++) await put(s, 1, { itemId: "tool.hoe.wood", star: null, rotten: false });
    const before = await bag();
    expect(await make(1)).toBe("farm.backpack_full");
    expect(await bag()).toEqual(before);
    await db.update(inventoryItems).set({ qty: PER }).where(and(eq(inventoryItems.playerId, me), eq(inventoryItems.slot, 0)));
    expect(await make(1)).toBe("ok"); // ใช้หมดกอง ช่องว่างพอดี
  });
});
