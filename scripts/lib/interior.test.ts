import { describe, expect, it } from "vitest";
import { parseTiledMap, type GameMap } from "../../src/shared/tilemap.js";
import { testRoom, type RawRoom } from "./interior.js";

/** ห้อง 4×3 เปล่า มีกำแพงรอบ (เว้นช่องประตูกลางล่าง) + spawn "entry" กลางห้อง + door ชี้ "@outside" */
function tiledRoomJson(opts: { withEntry?: boolean } = {}) {
  const { withEntry = true } = opts;
  const zones = [
    { id: 2, name: "ออก", type: "door", x: 48, y: 83.2, width: 32, height: 12.8, properties: [{ name: "targetMap", type: "string", value: "@outside" }, { name: "targetSpawn", type: "string", value: "-" }] },
    ...(withEntry ? [{ id: 1, name: "entry", type: "spawn", x: 64, y: 73.6, width: 0, height: 0, point: true }] : []),
  ];
  return {
    type: "map", version: "1.10", tiledversion: "1.11.0", orientation: "orthogonal", renderorder: "right-down",
    width: 4, height: 3, tilewidth: 32, tileheight: 32, infinite: false,
    tilesets: [{ firstgid: 1, source: "../tiles/ground.tsj" }],
    properties: [{ name: "devOnly", type: "bool", value: true }, { name: "draft", type: "bool", value: true }],
    layers: [
      { id: 1, name: "Ground", type: "tilelayer", width: 4, height: 3, x: 0, y: 0, opacity: 1, visible: true, data: Array(12).fill(4) },
      { id: 2, name: "Collision", type: "objectgroup", x: 0, y: 0, opacity: 1, visible: false, objects: [] },
      { id: 3, name: "Zones", type: "objectgroup", x: 0, y: 0, opacity: 1, visible: true, objects: zones },
    ],
  };
}

const emptyRaw: RawRoom = { props: [], interacts: [], zoneKinds: [] };

describe("testRoom", () => {
  it("ห้องดี (มี entry + door ถูกต้อง) ผ่านเช็กโครงสร้างหลักทุกข้อ", () => {
    const map = parseTiledMap("interior-fixture-good", tiledRoomJson());
    const maps = new Map<string, GameMap>([[map.id, map]]);
    const r = testRoom(maps, map.id, emptyRaw);

    const label = (needle: string) => r.checks.find((c) => c.label.includes(needle));
    expect(label('มี spawn "entry" จุดเดียว')?.status).toBe("ok");
    expect(label("door ชี้ออก")?.status).toBe("ok");
    expect(label("จุด entry ยืนได้")?.status).toBe("ok");
    expect(label("เดินถึงทุกช่องที่เดินได้จาก entry")?.status).toBe("ok");
  });

  it("ห้องที่ไม่มี entry ตก", () => {
    const map = parseTiledMap("interior-fixture-no-entry", tiledRoomJson({ withEntry: false }));
    const maps = new Map<string, GameMap>([[map.id, map]]);
    const r = testRoom(maps, map.id, emptyRaw);

    const entryCheck = r.checks.find((c) => c.label.includes('ต้องมี spawn ชื่อ "entry"'));
    expect(entryCheck?.status).toBe("fail");
    // ไม่มี entry → ข้ามการเดินจำลองทั้งชุดด้วย (เช็ก 4/9)
    expect(r.checks.some((c) => c.status === "fail" && c.label.includes("ข้ามการเดินจำลอง"))).toBe(true);
  });

  it("ห้องที่หาไม่เจอใน maps รายงาน ❌ เดียวแล้วไม่เดินจำลองต่อ", () => {
    const r = testRoom(new Map(), "interior-does-not-exist", emptyRaw);
    expect(r.checks).toHaveLength(1);
    expect(r.checks[0]?.status).toBe("fail");
  });
});
