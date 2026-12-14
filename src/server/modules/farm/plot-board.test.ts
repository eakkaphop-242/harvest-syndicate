import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { boardRows, plotKey } from "../../../shared/plot-board.js";
import { createMemoryDb } from "../../db/memory-db.js";
import { farmPlots, players } from "../../db/schema/index.js";
import type { Database } from "../../db/types.js";
import { loadMaps } from "../movement/maps.js";
import { createRefresher, readPlotOwners, syncPlots } from "./plot-board.js";
import { createFarm } from "./service.js";
import { standInFarmRules } from "./stand-in-rules.js";

const maps = loadMaps(undefined, { includeDev: true });
const farm = createFarm({ maps, rules: standInFarmRules(), world: { epoch: 0, worldSeed: 1 } });
const Z = "farm-lane-1";
let db: Database, close: () => Promise<void>;
beforeAll(async () => { ({ db, close } = await createMemoryDb()); });
afterAll(() => close());
const add = async (name: string) => {
  const [p] = await db.insert(players).values({ name }).returning();
  return { id: p!.id, plot: await farm.assignPlot(db, p!.id, Z) };
};
const board = async (me: string | null = null) => boardRows(await readPlotOwners(db, maps), Z, me);

describe("กระดานย่าน", () => {
  it("ครบ 16 แปลง เรียงตามเลข · คนใหม่ได้แปลงเลขน้อยสุดที่ว่าง (ติดปากซอย)", async () => {
    expect((await board()).map((r) => r.plot)).toEqual(Array.from({ length: 16 }, (_, i) => String(i + 1)));
    expect((await add("มะลิ")).plot).toBe("1");
    expect((await add("ต้น")).plot).toBe("2");
    expect((await board("ต้น")).slice(0, 3)).toEqual([
      { plot: "1", owner: "มะลิ", mine: false }, { plot: "2", owner: "ต้น", mine: true }, { plot: "3", owner: null, mine: false },
    ]);
  });

  it("เจ้าของออนไลน์/ออฟไลน์ กระดานเหมือนกันทุกตัวอักษร", async () => {
    const before = JSON.stringify([...(await readPlotOwners(db, maps))]);
    await db.update(players).set({ lastSeenAt: new Date(0) }).where(eq(players.name, "มะลิ"));
    expect(JSON.stringify([...(await readPlotOwners(db, maps))])).toBe(before);
  });

  it("ลบตัวละคร → แปลงว่างทันที · เล่นใหม่ชื่อใหม่ไม่มีอะไรโยงถึงชื่อเก่า", async () => {
    await db.delete(players).where(eq(players.name, "มะลิ"));
    expect((await board())[0]).toEqual({ plot: "1", owner: null, mine: false });
    expect((await add("กล้า")).plot).toBe("1");
    expect(JSON.stringify(await board())).not.toContain("มะลิ");
  });

  it("แปลงในแมปที่ถอดออกแล้วไม่ขึ้นกระดาน", async () => {
    const [p] = await db.insert(players).values({ name: "หลงแปลง" }).returning();
    await db.insert(farmPlots).values({ zone: "gone-lane", plot: "1", ownerId: p!.id });
    expect([...(await readPlotOwners(db, maps)).keys()]).not.toContain(plotKey("gone-lane", "1"));
  });

  it("syncPlots แก้เฉพาะช่องที่เปลี่ยน", () => {
    const sets: string[] = [];
    const t = new (class extends Map<string, string> { override set(k: string, v: string) { sets.push(k); return super.set(k, v); } })([["a", "1"], ["b", "2"], ["c", "3"]]);
    sets.length = 0;
    syncPlots(t, new Map([["a", "1"], ["b", ""]]));
    expect([sets, [...t]]).toEqual([["b"], [["a", "1"], ["b", ""]]]);
  });

  it("เรียกอ่านซ้อนกัน → อ่านทีละครั้ง และอ่านซ้ำอีกรอบหลังเรียกครั้งสุดท้าย · พังแล้วลองใหม่", async () => {
    let running = 0, max = 0, n = 0;
    const errors: unknown[] = [];
    const refresh = createRefresher(async () => {
      max = Math.max(max, ++running); n++;
      await new Promise((r) => setTimeout(r, 5));
      running--;
      if (n === 2) throw new Error("db");
    }, (e) => errors.push(e), (fn) => void setTimeout(fn, 1));
    refresh(); refresh(); refresh();
    await new Promise((r) => setTimeout(r, 80));
    expect([max, n, errors.length]).toEqual([1, 3, 1]);
  });
});
