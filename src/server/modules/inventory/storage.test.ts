import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { BALANCE } from "../../../shared/balance-config.js";
import { createMemoryDb } from "../../db/memory-db.js";
import { inventoryItems, players } from "../../db/schema/index.js";
import { withTx } from "../../db/tx.js";
import type { Database } from "../../db/types.js";
import { farmRules } from "../farm/index.js";
import { createFarm } from "../farm/service.js";
import { cutShippingBin } from "../market/shipping-bin.js";
import { loadMaps } from "../movement/maps.js";
import { GAME_DAY_MS } from "../world/clock.js";
import { createStorage, listStores } from "./storage.js";

// dev-sandbox: ที่เก็บของแปลง 1 — silo (1,1) · barn (3,0) · bin (1,10) | แปลง 2 — silo (14,5) · dev-house: ตู้เย็น (1,1)
const AT = { silo: [1, 2], barn: [4, 2], bin: [1, 10], silo2: [14, 6] } as const;
const CROP = "crop.spring.fast", H = 3_600_000, NOW = Date.parse("2026-12-14T03:00:00Z");
const maps = loadMaps(undefined, { includeDev: true });
const farm = createFarm({ maps, rules: farmRules, world: { epoch: 0, worldSeed: 1 } });
const storage = createStorage({ maps, farm });
let db: Database, close: () => Promise<void>, me: number, other: number, now: number;

beforeAll(async () => ({ db, close } = await createMemoryDb()), 30_000);
afterAll(() => close());
beforeEach(async () => {
  await db.delete(players);
  now = NOW;
  [{ id: me }, { id: other }] = (await db.insert(players).values([{ name: "me" }, { name: "other" }]).returning({ id: players.id })) as [{ id: number }, { id: number }];
  await farm.assignPlot(db, me, "dev-sandbox");
  await farm.assignPlot(db, other, "dev-sandbox");
});

const code = (p: Promise<unknown>) => p.then(() => "ok", (e) => e.code ?? String(e));
/** ยืนใต้ช่อง หันขึ้น */
const at = ([tx, ty]: readonly [number, number], playerId = me, zone = "dev-sandbox") => ({ playerId, body: { zone, x: tx * 32 + 16, y: (ty + 2) * 32, facing: "up" as const }, tileX: tx, tileY: ty });
const give = async (slot: number, itemId: string, qty: number, o: Partial<typeof inventoryItems.$inferInsert> = {}) =>
  (await db.insert(inventoryItems).values({ playerId: me, container: "backpack", slot, itemId, qty, star: itemId.startsWith("crop.") ? 3 : null, agedAt: new Date(now), ...o }).returning())[0]!;
const put = (t: readonly [number, number], slot: number, itemId: string, qty: number) => code(storage.deposit(db, { ...at(t), slot, itemId, qty }, now));
const take = (t: readonly [number, number], id: number, qty: number) => code(storage.withdraw(db, { ...at(t), id, qty }, now));
const rows = async (container: string, playerId = me) =>
  (await db.select().from(inventoryItems).where(and(eq(inventoryItems.playerId, playerId), eq(inventoryItems.container, container as "silo")))).sort((a, b) => a.id - b.id);
const qty = async (container: string) => (await rows(container)).map((r) => r.qty);

describe("ฝาก/ถอน (#202)", () => {
  it("ฝากบางส่วน → ถอนกลับ รวมกองเดิม ของไม่หายไม่งอก", async () => {
    await give(0, CROP, 10);
    expect(await put(AT.silo, 0, CROP, 4)).toBe("ok");
    expect([await qty("backpack"), await qty("silo")]).toEqual([[6], [4]]);
    const [s] = await rows("silo");
    expect(s).toMatchObject({ star: 3, slot: null });
    expect(await take(AT.silo, s!.id, 5)).toBe("farm.no_item");
    expect(await take(AT.silo, s!.id, 1)).toBe("ok");
    expect(await take(AT.silo, s!.id, 3)).toBe("ok");
    expect([await qty("backpack"), await qty("silo")]).toEqual([[10], []]);
  });

  it("อายุผักเดินต่อตามที่เก็บ ไม่รีเซ็ต: กระเป๋า 10 → Silo 10 → ตู้เย็น 100 → กระเป๋า = 15 ชม.", async () => {
    const fridge = at([1, 1], me, "dev-house");
    await give(0, CROP, 1);
    now += 10 * H; await put(AT.silo, 0, CROP, 1);
    now += 10 * H; await take(AT.silo, (await rows("silo"))[0]!.id, 1);
    await storage.deposit(db, { ...fridge, slot: 0, itemId: CROP, qty: 1 }, now);
    now += 100 * H; await storage.withdraw(db, { ...fridge, id: (await rows("fridge"))[0]!.id, qty: 1 }, now);
    expect((await rows("backpack"))[0]!.agedSeconds / 3600).toBeCloseTo(15);
  });

  it("ต้องอยู่ติดที่เก็บ · ช่องไม่มีที่เก็บ · ของแปลงคนอื่นใช้ไม่ได้ · ใช้แถวของคนอื่นไม่ได้", async () => {
    await give(0, CROP, 5);
    expect(await code(storage.deposit(db, { ...at(AT.silo), tileX: AT.barn[0], tileY: AT.barn[1], slot: 0, itemId: CROP, qty: 1 }, now))).toBe("farm.out_of_range");
    expect(await put([10, 12], 0, CROP, 1)).toBe("inventory.no_store");
    expect(await put(AT.silo2, 0, CROP, 1)).toBe("farm.no_permission");
    await put(AT.silo, 0, CROP, 5);
    const id = (await rows("silo"))[0]!.id;
    expect(await code(storage.withdraw(db, { ...at(AT.silo, other), id, qty: 1 }, now))).toBe("farm.no_permission");
    expect(await code(storage.withdraw(db, { ...at(AT.silo2, other), id, qty: 1 }, now))).toBe("farm.no_item");
    expect(await take(AT.barn, id, 1)).toBe("farm.no_item"); // ของอยู่ Silo ถอนที่ Barn ไม่ได้
    expect(await qty("silo")).toEqual([5]);
  });

  it("ที่เก็บรับของต่างกัน · ช่องกระเป๋าเปลี่ยนไปแล้ว = ไม่ย้าย", async () => {
    await give(0, CROP, 5); await give(1, "seed.spring.fast", 5); await give(2, "tool.hoe.wood", 1); await give(3, "fertilizer.compost", 5); await give(4, CROP, 5, { rotten: true });
    expect(await put(AT.silo, 2, "tool.hoe.wood", 1)).toBe("inventory.wrong_store");
    expect(await put(AT.barn, 0, CROP, 1)).toBe("inventory.wrong_store");
    expect(await put(AT.bin, 1, "seed.spring.fast", 1)).toBe("inventory.wrong_store");
    expect(await put(AT.bin, 4, CROP, 1)).toBe("inventory.wrong_store"); // เน่า
    expect(await put(AT.silo, 1, CROP, 1)).toBe("farm.no_item");
    for (const [t, s, i] of [[AT.silo, 1, "seed.spring.fast"], [AT.silo, 4, CROP], [AT.barn, 2, "tool.hoe.wood"], [AT.barn, 3, "fertilizer.compost"], [AT.bin, 0, CROP]] as const) expect(await put(t, s, i, 1)).toBe("ok");
  });

  it("ความจุนับเป็นชิ้น: เกิน = ไม่ใส่เลย · ฝากพร้อมกันก็ไม่เกิน · กระเป๋าเต็มถอนไม่ได้", async () => {
    const CAP = BALANCE.storage.silo.startItems;
    await give(0, CROP, 30); await give(1, CROP, 30, { star: 4 });
    expect(await put(AT.silo, 0, CROP, 30)).toBe("ok");
    expect(await put(AT.silo, 1, CROP, CAP - 30 + 1)).toBe("inventory.store_full");
    const both = await Promise.all([put(AT.silo, 1, CROP, CAP - 30), put(AT.silo, 1, CROP, 1)]);
    expect(both.filter((c) => c === "ok")).toHaveLength(1);
    expect((await qty("silo")).reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(CAP);
    await db.delete(inventoryItems).where(eq(inventoryItems.container, "backpack"));
    for (let s = 0; s < BALANCE.storage.backpack.startSlots; s++) await give(s, "tool.hoe.wood", 1);
    const before = await qty("silo");
    expect(await take(AT.silo, (await rows("silo"))[0]!.id, 1)).toBe("farm.backpack_full");
    expect(await qty("silo")).toEqual(before);
  });

  it("Shipping Bin: เอาคืนได้จนตัดรอบ · หยอดใหม่นับเวลาค้างใหม่ · ขายไปแล้วถอนไม่ได้", async () => {
    await give(0, CROP, 5);
    await put(AT.bin, 0, CROP, 5);
    now += GAME_DAY_MS - 1000;
    expect(await take(AT.bin, (await rows("shippingBin"))[0]!.id, 5)).toBe("ok");
    await put(AT.bin, 0, CROP, 5);
    const cut = (t: number) => withTx(db, (tx) => cutShippingBin(tx, t, new Date(t), { seasonAt: () => "spring" }));
    expect(await cut(now + 2000)).toEqual([]); // ยังค้างไม่ครบ
    const id = (await rows("shippingBin"))[0]!.id;
    expect(await cut(now + GAME_DAY_MS)).toHaveLength(1);
    now += GAME_DAY_MS + 1;
    expect(await take(AT.bin, id, 5)).toBe("farm.no_item");
  });

  it("ตู้เย็นในบ้าน: ใครเปิดก็เห็นแต่ของตัวเอง · listStores บอกความจุ + ความสด", async () => {
    const f = (p: number) => at([1, 1], p, "dev-house");
    await give(0, CROP, 2, { agedSeconds: 30 * 3600 });
    expect(await code(storage.deposit(db, { ...f(me), slot: 0, itemId: CROP, qty: 2 }, now))).toBe("ok");
    const id = (await rows("fridge"))[0]!.id;
    expect(await code(storage.withdraw(db, { ...f(other), id, qty: 1 }, now))).toBe("farm.no_item");
    const s = await listStores(db, me, now + 999 * H);
    expect(s.fridge).toEqual({ limit: BALANCE.spoilage.fridge.startItems, items: [{ id, itemId: CROP, qty: 2, star: 2, freshness: "downgraded", agedHours: 30 }] });
    expect([s.silo.limit, s.barn.limit, s.shippingBin.limit]).toEqual([50, 50, null]);
    expect((await listStores(db, other, now)).fridge.items).toEqual([]);
  });
});
