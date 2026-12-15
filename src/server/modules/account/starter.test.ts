import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { eq } from "drizzle-orm";
import express from "express";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BALANCE } from "../../../shared/balance-config.js";
import { DEFAULT_CHARACTER_APPEARANCE } from "../../../shared/protocol.js";
import type { Season } from "../../../shared/items.js";
import { withTx } from "../../db/tx.js";
import { createMemoryDb } from "../../db/memory-db.js";
import { economyLedger, farmPlots, inventoryItems, players } from "../../db/schema/index.js";
import type { Database } from "../../db/types.js";
import { createFarm } from "../farm/service.js";
import { standInFarmRules } from "../farm/stand-in-rules.js";
import { loadMaps } from "../movement/maps.js";
import { createAccounts, type AccountConfig } from "./service.js";
import { grantStarterKit, type StarterDeps } from "./starter.js";

// dev-sandbox มีแปลง "1" และ "2"
const maps = loadMaps(undefined, { includeDev: true });
const cfg: AccountConfig = { redirectUris: [], allowedOrigins: [], trustProxy: false, sessionTtlDays: 1, devLogin: true, nameMin: 2, nameMax: 16, deleteCooldownHours: 0 };

let db: Database, close: () => Promise<void>;
let season: Season = "spring";
let failHook = false;
const farm = createFarm({ maps, rules: standInFarmRules(), world: { epoch: 0, worldSeed: 1 } });
const starter: StarterDeps = { seasonAt: () => season, assignPlot: (tx, id, zone) => farm.assignPlotTx(tx, id, zone), zone: "dev-sandbox" };
let acc: ReturnType<typeof createAccounts>;
let base: string;
let server: ReturnType<typeof createServer>;

beforeAll(async () => {
  ({ db, close } = await createMemoryDb());
  acc = createAccounts({
    db: () => db,
    config: cfg,
    onCharacterCreated: async (tx, id, now) => {
      await grantStarterKit(tx, starter, id, now);
      if (failHook) throw new Error("boom");
    },
  });
  const app = express(); const api = express.Router(); acc.routes(api); app.use("/api", api);
  server = createServer(app);
  await new Promise<void>((r) => server.listen(0, r));
  base = `http://localhost:${(server.address() as AddressInfo).port}/api`;
});
afterAll(async () => { server.close(); await close(); });

const login = async (devId: string) => ((await (await fetch(`${base}/auth/dev-login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ devId }) })).json()) as { token: string }).token;
const call = async (t: string, method: string, path: string, body?: object) =>
  (await (await fetch(`${base}${path}`, { method, headers: { authorization: `Bearer ${t}`, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined })).json()) as any;
const newChar = async (devId: string, name: string) => {
  const t = await login(devId);
  const r = await call(t, "POST", "/character", { name, appearance: DEFAULT_CHARACTER_APPEARANCE });
  return { t, playerId: r.playerId as number, ok: r.ok as boolean, code: r.code as string | undefined };
};
const bag = (id: number) => db.select().from(inventoryItems).where(eq(inventoryItems.playerId, id)).orderBy(inventoryItems.slot);
const plotOf = async (id: number) => (await db.select().from(farmPlots).where(eq(farmPlots.ownerId, id)))[0]?.plot ?? null;

describe("ชุดเริ่มต้น (#78)", () => {
  it("สร้างตัวละคร → เครื่องมือไม้ 5 ชิ้น (1 ช่องต่อชิ้น) + เมล็ดช่องเร็วฤดูนี้ 8 + เงิน 50 + แปลง", async () => {
    const a = await newChar("a", "ชาวนาเอ");
    const items = (await bag(a.playerId)).map((r) => [r.slot, r.itemId, r.qty, r.star, r.container]);
    expect(items).toEqual([
      [0, "tool.hoe.wood", 1, null, "backpack"],
      [1, "tool.wateringCan.wood", 1, null, "backpack"],
      [2, "tool.axe.wood", 1, null, "backpack"],
      [3, "tool.pickaxe.wood", 1, null, "backpack"],
      [4, "tool.scythe.wood", 1, null, "backpack"],
      [5, "seed.spring.fast", BALANCE.starter.seedCount, null, "backpack"],
    ]);
    const [p] = await db.select().from(players).where(eq(players.id, a.playerId));
    expect(p!.cash).toBe(BALANCE.starter.coins);
    const ledger = await db.select().from(economyLedger).where(eq(economyLedger.playerId, a.playerId));
    expect(ledger.map((l) => [l.delta, l.reason, l.idempotencyKey])).toEqual([[50, "starter.kit", `starter:${a.playerId}`]]);
    expect(await plotOf(a.playerId)).toBe("1");
  });

  it("GET /api/character เห็นเงิน/แปลง/กระเป๋าของตัวเอง", async () => {
    const t = await login("a");
    const r = await call(t, "GET", "/character");
    expect(r.character).toMatchObject({ name: "ชาวนาเอ", cash: 50, plots: [{ zone: "dev-sandbox", plot: "1" }] });
    expect(r.character.backpack).toHaveLength(6);
    expect(r.character.stores.silo).toEqual({ limit: BALANCE.storage.silo.startItems, items: [] });
    expect(r.character.backpack[0]).toMatchObject({ itemId: "tool.hoe.wood", star: null, freshness: "fresh" });
    // ดาวที่ส่งให้ client = หลังคิดความสดแล้ว (#53)
    const [me] = await db.select().from(players).where(eq(players.name, "ชาวนาเอ"));
    const [x] = await db.insert(inventoryItems).values({ playerId: me!.id, container: "backpack", slot: 9, itemId: "crop.spring.fast", qty: 1, star: 4, agedSeconds: 30 * 3600 }).returning();
    expect((await call(t, "GET", "/character")).character.backpack.at(-1)).toMatchObject({ slot: 9, star: 3, freshness: "downgraded" });
    await db.delete(inventoryItems).where(eq(inventoryItems.id, x!.id));
    expect((await call(await login("no-char"), "GET", "/character")).code).toBe("account.no_character");
  });

  it("ฤดูร้อน → ได้เมล็ดช่องเร็วของฤดูร้อน", async () => {
    season = "summer";
    const b = await newChar("b", "ชาวนาบี");
    expect((await bag(b.playerId)).at(-1)!.itemId).toBe("seed.summer.fast");
    expect(await plotOf(b.playerId)).toBe("2");
    season = "spring";
  });

  it("แปลงเต็ม → ยังสร้างตัวละครได้และได้ของครบ แต่ไม่มีแปลง", async () => {
    const c = await newChar("c", "ชาวนาซี");
    expect(c.ok).toBe(true);
    expect(await plotOf(c.playerId)).toBeNull();
    expect(await bag(c.playerId)).toHaveLength(6);
  });

  it("แจกซ้ำ (เช่น เรียกซ้ำ/รันซ้ำ) → ไม่ได้ของ/เงินเพิ่ม", async () => {
    const [a] = await db.select().from(players).where(eq(players.name, "ชาวนาเอ"));
    const r = await withTx(db, (tx) => grantStarterKit(tx, starter, a!.id, Date.now()));
    expect(r).toMatchObject({ granted: false, plot: "1" });
    expect(await bag(a!.id)).toHaveLength(6);
    expect((await db.select().from(players).where(eq(players.id, a!.id)))[0]!.cash).toBe(50);
  });

  it("ลบตัวละคร → แปลงคืน · สร้างใหม่ได้ชุดใหม่ + แปลงที่ว่าง", async () => {
    const t = await login("a");
    expect((await call(t, "DELETE", "/character")).ok).toBe(true);
    expect(await db.select().from(farmPlots).where(eq(farmPlots.plot, "1"))).toEqual([]);
    const r = await call(t, "POST", "/character", { name: "ชาวนาเอสอง", appearance: DEFAULT_CHARACTER_APPEARANCE });
    expect(await plotOf(r.playerId)).toBe("1");
    expect((await db.select().from(players).where(eq(players.id, r.playerId)))[0]!.cash).toBe(50);
    expect(await bag(r.playerId)).toHaveLength(6);
  });

  it("แจกของพัง → ไม่สร้างตัวละครเลย (Tx เดียวกัน)", async () => {
    failHook = true;
    const t = await login("d");
    const r = await fetch(`${base}/character`, {
      method: "POST",
      headers: { authorization: `Bearer ${t}`, "content-type": "application/json" },
      body: JSON.stringify({ name: "ชาวนาดี", appearance: DEFAULT_CHARACTER_APPEARANCE }),
    });
    failHook = false;
    expect(r.status).toBe(500);
    expect(await db.select().from(players).where(eq(players.name, "ชาวนาดี"))).toEqual([]);
    expect((await call(await login("d"), "GET", "/auth/me")).character).toBeNull();
  });
});
