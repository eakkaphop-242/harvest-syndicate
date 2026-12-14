import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { blocked, parseTiledMap } from "./tilemap.js";
import { connectWorld, placeBuilding, type BuildingKind, type BuildingsFile } from "./town.js";

const T = 32;
type Obj = { type: string; name: string; x: number; y: number; w: number; h: number; level?: number };
const piece = (id: string, objs: Obj[], solid: number[] = []) => parseTiledMap(id, {
  width: 10, height: 10, tilewidth: T, tileheight: T,
  layers: [
    { name: "Collision", type: "tilelayer", data: Array.from({ length: 100 }, (_, i) => (solid.includes(i) ? 1 : 0)) },
    { name: "Collision@1", type: "tilelayer", data: Array(100).fill(0) },
    { name: "Zones", type: "objectgroup", objects: objs.map((o, i) => ({ id: i + 1, type: o.type, name: o.name, x: o.x * T, y: o.y * T, width: o.w * T, height: o.h * T, properties: o.level === undefined ? [] : [{ name: "level", value: o.level }] })) },
  ],
});
const E = (y = 3, level?: number): Obj => ({ type: "edge", name: "E1", x: 9, y, w: 1, h: 4, level });
const W = (y = 3, level?: number): Obj => ({ type: "edge", name: "W1", x: 0, y, w: 1, h: 4, level });
const join = (a: ReturnType<typeof piece>, b: ReturnType<typeof piece>, bx = 10, by = 0) => {
  const maps = new Map([[a.id, a], [b.id, b]]);
  connectWorld("t.world", { maps: [{ fileName: "a.tmj", x: 0, y: 0 }, { fileName: "b.tmj", x: bx * T, y: by * T }] }, maps);
  return maps;
};

describe("ต่อชิ้นแมปตาม .world", () => {
  it("ช่องต่อตรงกัน → เชื่อมสองทาง · เลื่อนชิ้นให้ตรงกันในพิกัดโลกได้", () => {
    const m = join(piece("a", [E()]), piece("b", [W()]));
    expect(m.get("a")!.edges[0]!.to).toEqual({ map: "b", dx: -320, dy: 0 });
    expect(m.get("b")!.edges[0]!.to).toEqual({ map: "a", dx: 320, dy: 0 });
    expect(join(piece("a", [E(3)]), piece("b", [W(1)]), 10, 2).get("a")!.edges[0]!.to).toMatchObject({ map: "b", dy: -64 });
  });
  it("ถอดชิ้นข้าง ๆ ออก = ทางปิด ไม่ error", () => {
    const a = piece("a", [E()]);
    connectWorld("t", { maps: [{ fileName: "a.tmj", x: 0, y: 0 }, { fileName: "gone.tmj", x: 320, y: 0 }] }, new Map([["a", a]]));
    expect(a.edges[0]!.to).toBeUndefined();
  });
  it("ต่อผิด → error บอกชิ้นและช่อง", () => {
    expect(() => join(piece("a", [E(3)]), piece("b", [W(4)]))).toThrow(/a\/E1.*ไม่มีช่องต่อตรงกัน/);
    expect(() => join(piece("a", [E()]), piece("b", [W()]), 5)).toThrow(/ซ้อนทับ/);
    expect(() => join(piece("a", [E(3, 1)]), piece("b", [W(3, 0)]))).toThrow(/คนละชั้น/);
    expect(() => join(piece("a", [E()], [49]), piece("b", [W()]))).toThrow(/ของทึบ/);
    expect(() => piece("a", [{ ...E(), h: 3 }])).toThrow(/4 ช่อง/);
    expect(() => piece("a", [{ ...E(), x: 8 }])).toThrow(/ชิดขอบ/);
  });
});

describe("อาคารบนล็อต", () => {
  const lot: Obj = { type: "lot", name: "L", x: 1, y: 1, w: 6, h: 4 };
  const room = () => parseTiledMap("room", { width: 4, height: 4, tilewidth: T, tileheight: T, layers: [{ name: "Zones", type: "objectgroup", objects: [{ id: 1, type: "spawn", name: "entry", x: 64, y: 64 }] }] });
  const kinds: Record<string, BuildingKind> = { shop: { sprite: "s", size: [4, 3], room: "room" }, big: { sprite: "s", size: [7, 3] }, stall: { sprite: "s", size: [3, 2] } };
  const setup = (objs: Obj[] = [lot], solid: number[] = []) => new Map([["a", piece("a", objs, solid)], ["room", room()]]);
  it("ชิดล่าง กลางล็อต · มีช่องประตู · ห้องรู้ว่าออกไปหน้าอาคารไหน", () => {
    const m = setup();
    placeBuilding(m, kinds, "a", "L", "shop");
    const box = (tx: number, ty: number) => blocked(m.get("a")!, { x: tx * T + 8, y: ty * T + 8, w: 4, h: 4 });
    expect([box(2, 2), box(5, 4), box(1, 4), box(2, 1), box(6, 4)]).toEqual([true, true, false, false, false]);
    expect(m.get("a")!.built.get("L")!.door).toMatchObject({ x: 4 * T, targetMap: "room", targetSpawn: "entry" });
    expect(m.get("room")!.outside).toMatchObject({ map: "a", x: 4.5 * T });
  });
  it("ข้อมูลผิด → error และอาคารเดิมยังอยู่", () => {
    const m = setup([lot, { ...lot, name: "L2", y: 5 }]);
    placeBuilding(m, kinds, "a", "L", "stall");
    expect(() => placeBuilding(m, kinds, "a", "L", "big")).toThrow(/ใหญ่กว่าล็อต/);
    expect(() => placeBuilding(m, kinds, "a", "L", "constructor")).toThrow(/ไม่รู้จักอาคาร/);
    expect(() => placeBuilding(m, kinds, "a", "nope", "stall")).toThrow(/ไม่มีในแมป/);
    expect(m.get("a")!.built.get("L")!.building).toBe("stall");
    placeBuilding(m, kinds, "a", "L", "shop");
    expect(() => placeBuilding(m, kinds, "a", "L2", "shop")).toThrow(/อยู่แล้ว/);
  });
  it("หน้าประตูมีของขวาง → error", () => {
    expect(() => placeBuilding(setup([lot], [54]), kinds, "a", "L", "shop")).toThrow(/ของขวาง/);
  });
});

it("buildings.json: ขนาดฐานตรงกับความกว้างภาพใน art/sets.json ทุกหลัง", () => {
  const data = JSON.parse(readFileSync("public/game/maps/buildings.json", "utf8")) as BuildingsFile;
  const sets = JSON.parse(readFileSync("art/sets.json", "utf8")) as { sets: { dir: string; sheets: { slug: string; cell: string }[] }[] };
  const cell = new Map(sets.sets.filter((s) => s.dir === "buildings").flatMap((s) => s.sheets.map((x) => [x.slug, x.cell] as const)));
  for (const [id, b] of Object.entries(data.buildings!)) expect([id, cell.get(b.sprite)?.split("x")[0]]).toEqual([id, String(b.size[0] * T)]);
});
