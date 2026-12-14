import { describe, expect, it } from "vitest";
import { blocked, levelsReach, parseTiledMap, plotAt, step, storeAt, type MoveParams } from "./tilemap.js";

// ค่าทดสอบเท่านั้น (ความเร็ว/กล่องชนจริงยังไม่เคาะ)
const P: MoveParams = { speedTilesPerSec: 4, hitbox: { w: 20, h: 12 } };
const T = 32;
const map = parseTiledMap("t", {
  width: 10, height: 10, tilewidth: T, tileheight: T,
  layers: [
    { name: "Collision", type: "tilelayer", width: 10, height: 10, data: Array.from({ length: 100 }, (_, i) => (i % 10 === 5 && Math.floor(i / 10) < 8 ? 1 : 0)) }, // กำแพงคอลัมน์ 5 แถว 0–7
    { name: "Collision", type: "objectgroup", objects: [{ id: 1, x: 0, y: 8 * T, width: 2 * T, height: T }] },
    { name: "Zones", type: "objectgroup", objects: [
      { id: 2, name: "start", type: "spawn", x: 48, y: 48 },
      { id: 3, type: "door", x: 7 * T, y: 0, width: T, height: 16, properties: [{ name: "targetMap", value: "x" }, { name: "targetSpawn", value: "y" }] },
    ] },
  ],
});

describe("parseTiledMap", () => {
  it("อ่าน Collision ทั้ง tile layer และ object layer + spawn/door", () => {
    expect(map.solid[5]).toBe(1);
    expect(map.solidRects).toHaveLength(1);
    expect(map.spawns.get("start")).toEqual({ x: 48, y: 48 });
    expect(map.doors[0]).toMatchObject({ targetMap: "x", targetSpawn: "y" });
  });
  it("ไฟล์ผิด/ประตูไม่มีปลายทาง → error", () => {
    expect(() => parseTiledMap("bad", { layers: [] })).toThrow();
    expect(() => parseTiledMap("d", { width: 1, height: 1, tilewidth: 32, tileheight: 32, layers: [{ name: "Zones", type: "objectgroup", objects: [{ id: 1, type: "door", x: 0, y: 0 }] }] })).toThrow(/targetMap/);
  });
});

describe("step (ขยับ 1 tick)", () => {
  it("เดิน 1 วินาที = speed tiles · ทแยงไม่เร็วกว่าตรง", () => {
    const a = step(map, { x: 48, y: 200 }, { dx: 0, dy: 1 }, 250, P);
    expect(a.y - 200).toBeCloseTo(P.speedTilesPerSec * T * 0.25);
    const d = step(map, { x: 48, y: 100 }, { dx: 1, dy: 1 }, 250, P);
    expect(Math.hypot(d.x - 48, d.y - 100)).toBeCloseTo(P.speedTilesPerSec * T * 0.25);
  });
  it("ชนกำแพงหยุด ไม่ทะลุ แม้ dt ยาวมาก", () => {
    const r = step(map, { x: 4 * T, y: 100 }, { dx: 1, dy: 0 }, 5000, P);
    expect(r.x + P.hitbox.w / 2).toBeLessThanOrEqual(5 * T);
    expect(blocked(map, { x: r.x - 10, y: 88, w: 20, h: 12 })).toBe(false);
  });
  it("ชนกำแพงแนวหนึ่งแล้วไถลไปอีกแกนได้", () => {
    const r = step(map, { x: 5 * T - 11, y: 100 }, { dx: 1, dy: 1 }, 100, P);
    expect(r.x).toBeCloseTo(5 * T - 10, 1); // ชิดกำแพงพอดี
    expect(r.x).toBeLessThanOrEqual(5 * T - 10);
    expect(r.y).toBeGreaterThan(100);
  });
  it("ออกนอกขอบแมปไม่ได้ · ชนสี่เหลี่ยมจาก object layer", () => {
    const e = step(map, { x: 11, y: 13 }, { dx: -1, dy: -1 }, 1000, P);
    expect(e.x).toBeCloseTo(10, 1); // ชิดขอบซ้าย (กล่องกว้าง 20)
    expect(e.y).toBeCloseTo(12, 1); // ชิดขอบบน (กล่องสูง 12)
    const r = step(map, { x: 20, y: 7 * T }, { dx: 0, dy: 1 }, 2000, P);
    expect(r.y).toBeLessThanOrEqual(8 * T);
  });
});

describe("ที่เก็บของ (type = store)", () => {
  const mk = (name: string, plot?: string, w = 2 * T) => parseTiledMap("s", { width: 4, height: 4, tilewidth: T, tileheight: T, layers: [{ name: "Zones", type: "objectgroup", objects: [
    { id: 1, type: "plot", name: "1", x: 0, y: 2 * T, width: T, height: T },
    { id: 2, type: "store", name, x: 0, y: 0, width: w, height: T, ...(plot ? { properties: [{ name: "plot", value: plot }] } : {}) },
  ] }] });
  it("หาเจอเฉพาะช่องที่ครอบ · ชื่อผิด/ไม่มีขนาด/ผูกแปลงที่ไม่มี = error ตอนโหลด", () => {
    expect(storeAt(mk("silo", "1"), { tx: 1, ty: 0 })).toMatchObject({ kind: "silo", plot: "1", level: 0 });
    expect(storeAt(mk("fridge"), { tx: 2, ty: 0 })).toBeUndefined();
    expect(() => mk("chest")).toThrow(/silo/);
    expect(() => mk("silo", "1", 0)).toThrow(/ขนาด/);
    expect(() => mk("silo", "9")).toThrow(/แปลง "9"/);
  });
});

describe("ชั้นสูง-ต่ำ", () => {
  const props = (o: Record<string, unknown>) => Object.entries(o).map(([name, value]) => ({ name, value }));
  const mk = (layers: object[]) => parseTiledMap("lv", { width: 4, height: 4, tilewidth: T, tileheight: T, layers });
  const up = { name: "Collision@1", type: "tilelayer", data: Array(16).fill(0) };
  const zone = (level: unknown) => ({ name: "Zones", type: "objectgroup", objects: [{ id: 1, type: "level", x: 0, y: 0, width: T, height: T, properties: props({ level }) }] });
  it("แมปผิดกติกา → error ตอนโหลด ไม่ใช่ตอนเล่น", () => {
    expect(() => mk([zone(1)])).toThrow(/Collision@1/);
    expect(() => mk([up, zone(2)])).toThrow(/0 หรือ 1/);
    expect(() => mk([up, zone(undefined)])).toThrow(/level/);
    expect(() => mk([{ name: "Collision@2", type: "tilelayer", data: [] }])).toThrow(/Collision@2/);
    expect(mk([]).upper).toBeNull();
  });
  it("คนละชั้นเอื้อมไม่ถึง · ยืนหัว/ท้ายบันได = เอื้อมถึงสองชั้น", () => {
    const m = mk([up, zone(1)]);
    const far = { tx: 2, ty: 2 }, stair = { tx: 0, ty: 0 };
    expect(levelsReach(m, { level: 0, tile: far }, { level: 1, tile: far })).toBe(false);
    expect(levelsReach(m, { level: 1, tile: far }, { level: 1, tile: far })).toBe(true);
    expect(levelsReach(m, { level: 0, tile: stair }, { level: 1, tile: far })).toBe(true);
  });
  it("แปลงอยู่ชั้นไหน ทำฟาร์ม/ขโมยได้จากชั้นนั้นเท่านั้น", () => {
    const m = mk([up, { name: "Zones", type: "objectgroup", objects: [{ id: 1, type: "plot", name: "9", x: 0, y: 0, width: T, height: T, properties: props({ level: 1 }) }] }]);
    expect([plotAt(m, { tx: 0, ty: 0 }, 1), plotAt(m, { tx: 0, ty: 0 })]).toEqual(["9", null]);
  });
});
