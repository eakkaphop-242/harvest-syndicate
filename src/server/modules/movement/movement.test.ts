import { describe, expect, it } from "vitest";
import { loadMaps } from "./maps.js";
import { createMovement } from "./service.js";
import { parseTiledMap } from "../../../shared/tilemap.js";
import { connectWorld } from "../../../shared/town.js";

const P = { speedTilesPerSec: 4, hitbox: { w: 20, h: 12 } }; // ค่าทดสอบ
const maps = loadMaps(undefined, { includeDev: true });
const mk = () => ({ zone: "", x: 0, y: 0, facing: "down" as const, moving: false, away: false, boating: false }) as { zone: string; x: number; y: number; facing: "up" | "down" | "left" | "right"; moving: boolean; away: boolean; boating: boolean; level?: 0 | 1 };

describe("movement (แมป dev)", () => {
  it("โหลดแมป dev + production ไม่โหลดแมป dev", () => {
    expect([...maps.keys()]).toEqual(expect.arrayContaining(["dev-bridge", "dev-house", "dev-room", "dev-sandbox", "dev-town-civic", "dev-town-plaza"]));
    expect(loadMaps().size).toBe(0);
  });

  it("เกิดที่จุด start · ไม่มีเจตนา = ไม่ขยับ · ส่งทิศ = ขยับและหัน", () => {
    const m = createMovement(maps, P, { zone: "dev-sandbox", spawn: "start" });
    const p = mk();
    m.spawn(p);
    const start = { x: p.x, y: p.y };
    expect(start).toEqual(maps.get("dev-sandbox")!.spawns.get("start"));
    m.tick([["a", p]], 50);
    expect({ x: p.x, y: p.y, moving: p.moving }).toEqual({ ...start, moving: false });
    m.setIntent("a", { dx: 1, dy: 0 });
    m.tick([["a", p]], 50);
    expect(p.x).toBeGreaterThan(start.x);
    expect(p).toMatchObject({ facing: "right", moving: true });
  });

  it("เดินขึ้นไปชนประตูบ้าน → ย้ายเข้า dev-house · เดินลงประตูในบ้าน → กลับออกมาหน้าบ้าน", () => {
    const m = createMovement(maps, P, { zone: "dev-sandbox", spawn: "fromHouse" });
    const p = mk();
    m.spawn(p);
    m.setIntent("a", { dx: 0, dy: -1 });
    for (let i = 0; i < 40 && p.zone === "dev-sandbox"; i++) m.tick([["a", p]], 50);
    expect(p.zone).toBe("dev-house");
    m.setIntent("a", { dx: 0, dy: 1 });
    for (let i = 0; i < 40 && p.zone === "dev-house"; i++) m.tick([["a", p]], 50);
    expect(p.zone).toBe("dev-sandbox");
    expect({ x: p.x, y: p.y }).toEqual(maps.get("dev-sandbox")!.spawns.get("fromHouse"));
  });

  it("หลุดเน็ต (away) → หยุดขยับแม้มีเจตนาค้าง", () => {
    const m = createMovement(maps, P, { zone: "dev-sandbox", spawn: "start" });
    const p = mk();
    m.spawn(p);
    m.setIntent("a", { dx: 1, dy: 0 });
    p.away = true;
    const x = p.x;
    m.tick([["a", p]], 500);
    expect(p.x).toBe(x);
  });

  describe("ชั้นสูง-ต่ำ (dev-bridge: สะพานตะวันออก-ตะวันตก มีทางลอดเหนือ-ใต้)", () => {
    const walk = (spawn: string, dx: -1 | 0 | 1, dy: -1 | 0 | 1, ticks: number) => {
      const m = createMovement(maps, P, { zone: "dev-bridge", spawn });
      const p = mk();
      m.spawn(p, "a");
      m.setIntent("a", { dx, dy });
      const seen = [p.level];
      for (let i = 0; i < ticks; i++) { m.tick([["a", p]], 50); if (seen.at(-1) !== p.level) seen.push(p.level); }
      return { p, seen, m };
    };
    it("ขึ้นบันได → ข้ามสะพาน → ลงอีกฝั่ง: ชั้น 0 → 1 → 0", () => {
      const { p, seen } = walk("start", 1, 0, 80);
      expect(seen).toEqual([0, 1, 0]);
      expect(p.x).toBeGreaterThan(10.5 * 32);
    });
    it("เดินลอดใต้สะพาน: อยู่ชั้น 0 ตลอด และทะลุไปอีกฝั่ง", () => {
      const { p, seen } = walk("under", 0, 1, 50);
      expect(seen).toEqual([0]);
      expect(p.y).toBeGreaterThan(6 * 32);
    });
    it("อยู่บนสะพาน: เดินตกขอบไม่ได้ · โดนหวดก็ไม่ตก", () => {
      const { p, m } = walk("onBridge", 0, 1, 40);
      expect(p).toMatchObject({ level: 1, y: 5 * 32 });
      expect(m.knockback("a", "down", 2)).toBe(false);
    });
    it("อยู่ล่าง: เสาสะพานขวาง เดินทะลุไม่ได้", () => {
      const { p } = walk("under", 0, 1, 14); // ใต้สะพาน
      expect(Math.floor(p.y / 32)).toBe(4);
      const m = createMovement(maps, P, { zone: "dev-bridge", spawn: "under" });
      m.spawn(p, "a"); p.x = 6 * 32; p.y = 4.8 * 32;
      m.setIntent("a", { dx: 1, dy: 0 });
      for (let i = 0; i < 40; i++) m.tick([["a", p]], 50);
      expect(p.x).toBeCloseTo(7 * 32 - 10, 1);
      expect(p.level).toBe(0);
    });
  });

  describe("เมืองเป็นชิ้น + ล็อตอาคาร (dev-town)", () => {
    const kinds = { shop: { sprite: "x", size: [5, 3] as [number, number], room: "dev-room" }, stall: { sprite: "x", size: [3, 2] as [number, number] } };
    const start = () => {
      const fresh = loadMaps(undefined, { includeDev: true }); // แก้ล็อตได้โดยไม่กระทบเทสต์อื่น
      const m = createMovement(fresh, P, { zone: "dev-town-plaza", spawn: "start" });
      const p = mk();
      m.spawn(p, "a");
      const go = (dx: -1 | 0 | 1, dy: -1 | 0 | 1, until: () => boolean, max = 200) => {
        m.setIntent("a", { dx, dy });
        for (let i = 0; i < max && !until(); i++) m.tick([["a", p]], 50);
        return until();
      };
      return { m, p, go };
    };
    it("เดินข้ามช่องต่อไปชิ้นถัดไป ตำแหน่งต่อเนื่อง · ไม่เด้งกลับ · เดินกลับได้", () => {
      const { m, p, go } = start();
      const x = p.x;
      expect(go(0, -1, () => p.zone === "dev-town-civic")).toBe(true);
      expect({ x: p.x, y: p.y }).toEqual({ x, y: 10 * 32 });
      m.tick([["a", p]], 50);
      expect(p.zone).toBe("dev-town-civic");
      expect(p.y).toBeLessThan(10 * 32);
      expect(go(0, 1, () => p.zone === "dev-town-plaza")).toBe(true);
      expect(p.y).toBe(12);
    });
    it("ช่องต่อที่ยังไม่มีชิ้นมาต่อ = ทางปิด", () => {
      const { p, go } = start();
      go(1, 0, () => p.zone !== "dev-town-plaza");
      expect(p.zone).toBe("dev-town-plaza");
      expect(p.x).toBeCloseTo(20 * 32 - 10, 3);
    });
    it("เข้าร้านบนล็อต → ออกมาหน้าร้าน · ย้ายร้านไปล็อตอื่นแล้วออกที่ใหม่ โดยไม่แก้แมปห้อง", () => {
      const { m, p, go } = start();
      p.x = 4.5 * 32; p.y = 8 * 32;
      expect(go(0, -1, () => p.zone === "dev-room")).toBe(true);
      m.setLot(kinds, "dev-town-plaza", "shop-1", null);
      m.setLot(kinds, "dev-town-plaza", "shop-2", "shop");
      expect(go(0, 1, () => p.zone === "dev-town-plaza")).toBe(true);
      expect(p.x).toBe(15.5 * 32);
    });
    it("เดินชน/เลียบหน้าร้านไม่หลุดเข้าประตู", () => {
      const { p, go } = start();
      p.x = 2.5 * 32; p.y = 6 * 32 + 12;
      go(1, -1, () => p.x > 6 * 32, 12);
      expect(p.zone).toBe("dev-town-plaza");
    });
    it("สร้างอาคารทับคน → ถูกย้ายมาหน้าอาคาร · รื้อแล้วเดินผ่านได้", () => {
      const { m, p, go } = start();
      p.x = 15.5 * 32; p.y = 5 * 32;
      m.setLot(kinds, "dev-town-plaza", "shop-2", "stall");
      expect(p.y).toBeGreaterThan(6 * 32);
      go(0, -1, () => false, 40);
      expect(p.y).toBeCloseTo(6 * 32 + 12, 1);
      m.setLot(kinds, "dev-town-plaza", "shop-2", null);
      go(0, -1, () => false, 40);
      expect(p.y).toBeLessThan(4 * 32);
    });
  });

  it("ร่างเมืองจริง: จากจัตุรัสเดินถึงทุกร้าน ทุกย่าน ทั้งบนและใต้สะพาน", () => {
    // ไล่เดินทีละครึ่งช่องจากจุดเกิดด้วยระบบเดินจริง (ชน/ชั้น/ช่องต่อ/ประตู) จนไม่มีที่ใหม่
    const m = createMovement(maps, P, { zone: "town-plaza", spawn: "start" });
    const first = mk(); m.spawn(first);
    type At = { zone: string; x: number; y: number; level?: 0 | 1 };
    const key = (a: At) => `${a.zone}:${Math.round(a.x / 16)}:${Math.round(a.y / 16)}:${a.level ?? 0}`;
    const seen = new Map<string, At>([[key(first), { ...first }]]), queue: At[] = [{ ...first }], zones = new Set<string>();
    while (queue.length) {
      const at = queue.pop()!;
      zones.add(at.zone);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const p = { ...mk(), ...at };
        m.setIntent("w", { dx, dy });
        m.tick([["w", p]], 125); // 4 ช่อง/วิ × 0.125 = ครึ่งช่อง
        if (!seen.has(key(p))) { const next = { zone: p.zone, x: p.x, y: p.y, level: p.level }; seen.set(key(p), next); queue.push(next); }
      }
    }
    expect([...zones].filter((z) => !z.startsWith("interior-")).sort()).toEqual(["beach", "farm-lane-1", "mountain", "town-civic", "town-docks", "town-plaza"]);
    // ประตูแคบกว่าก้าวครึ่งช่อง → จากจุดที่เดินถึงจริงหน้าร้าน ขยับให้ตรงประตูแล้วเดินขึ้น ต้องเข้าห้องได้ครบ
    const doors = ["town-civic", "town-plaza", "town-docks"].flatMap((z) => [...maps.get(z)!.built.values()].flatMap((b) => (b.door ? [{ z, d: b.door }] : [])));
    expect(doors).toHaveLength(8);
    expect(doors.filter(({ z, d }) => {
      const cx = d.x + d.w / 2;
      return ![...seen.values()].filter((a) => a.zone === z && (a.level ?? 0) === (d.level ?? 0) && Math.abs(a.x - cx) < 32 && a.y > d.y + d.h && a.y < d.y + 64).some((a) => {
        const p = { ...mk(), ...a };
        for (let i = 0; i < 40 && p.zone === z; i++) {
          m.setIntent("w", Math.abs(p.x - cx) > 3 ? { dx: p.x < cx ? 1 : -1, dy: 0 } : { dx: 0, dy: -1 });
          m.tick([["w", p]], 25);
        }
        return p.zone === d.targetMap;
      });
    }).map(({ d }) => d.targetMap)).toEqual([]);
    const reached = (zone: string, tx: number, ty: number, level: number) => [0, 1].some((a) => [0, 1].some((b) => seen.has(`${zone}:${tx * 2 + a}:${ty * 2 + b}:${level}`)));
    expect(reached("town-plaza", 35, 18, 1)).toBe(true); // บนสะพานเหนือน้ำ
    expect(reached("town-plaza", 35, 18, 0)).toBe(false); // ในน้ำ
    for (const x of [31, 39]) expect(reached("town-plaza", x, 19, 0)).toBe(true); // ลอดใต้สะพานสองฝั่ง
    expect(reached("town-docks", 13, 14, 0)).toBe(true); // ปลายท่าเรือฝั่งซ้าย
    expect(reached("town-docks", 26, 14, 0)).toBe(true); // ปลายท่าเรือฝั่งขวา
    expect(reached("town-docks", 21, 15, 0)).toBe(false); // ทะเลหน้าท่า
    expect(reached("town-docks", 35, 3, 1)).toBe(true); // บนสะพานข้ามปากคลองท่าเรือ (ชั้น 1)
    expect(reached("town-civic", 34, 34, 0)).toBe(true); // ฝั่งพิพิธภัณฑ์ ข้ามสะพานเรียบ
    expect(reached("mountain", 24, 24, 0)).toBe(true); // ข้างน้ำพุร้อน (ขึ้นบันไดชั้นแรก)
    expect(reached("mountain", 15, 11, 0)).toBe(true); // โซนปากเหมือง & รางรถแร่ (บันไดชั้นสอง)
    expect(reached("mountain", 4, 4, 0)).toBe(false); // เหนือหน้าผาชั้นบนสุด ขึ้นไม่ได้
    expect(reached("mountain", 51, 25, 0)).toBe(true); // ทางเดินภูเขาเชื่อมฝั่งตะวันออกเข้า town-civic
    expect(reached("beach", 20, 42, 0)).toBe(true); // บนหาด
    expect(reached("beach", 20, 54, 0)).toBe(false); // ในทะเล
    expect(reached("farm-lane-1", 51, 58, 0)).toBe(true); // สะพานไม้กลางทะเลสาบ & ศาลากลางน้ำ
    const farm = maps.get("farm-lane-1")!;
    const homes = [...farm.lots.values()].filter((l) => /^home-\d+$/.test(l.name));
    expect(homes).toHaveLength(8);
    // เดินถึงหน้าบ้านผู้เล่นทุกแปลง
    expect(homes.filter((l) => ![0, 1, 2, 3, 4, 5, 6].some((i) => reached("farm-lane-1", l.x / 32 + i, (l.y + l.h) / 32, 0))).map((l) => l.name)).toEqual([]);
    // ทุกแปลงมี Silo · คลังของ · Shipping Bin และเดินไปยืนติดได้ · แปลงผักเดินเข้าได้ทุกช่อง
    expect(farm.plots.size).toBe(8);
    expect(farm.stores).toHaveLength(24);
    const beside = (s: { x: number; y: number; w: number; h: number }) => {
      const x = s.x / 32, y = s.y / 32, w = s.w / 32, h = s.h / 32;
      return Array.from({ length: w }, (_, i) => [x + i, y + h]).concat(Array.from({ length: h }, (_, j) => [x - 1, y + j]), Array.from({ length: h }, (_, j) => [x + w, y + j]), Array.from({ length: w }, (_, i) => [x + i, y - 1]));
    };
    expect(farm.stores.filter((s) => !beside(s).some(([x, y]) => reached("farm-lane-1", x!, y!, 0))).map((s) => `${s.plot}:${s.kind}`)).toEqual([]);
    expect([...farm.plots].filter(([, p]) => Array.from({ length: 16 }, (_, i) => [p.x / 32 + (i % 4), p.y / 32 + Math.floor(i / 4)]).some(([x, y]) => !reached("farm-lane-1", x!, y!, 0))).map(([n]) => n)).toEqual([]);
  }, 30_000);

  it("#212 เมืองจริง: ซีไทล์ใน Ground พายเรือได้จากท่าจนถึงโซน nearshore", () => {
    const m = createMovement(maps, P, { zone: "town-plaza", spawn: "start" });
    const p = mk();
    m.spawn(p, "boat-test");
    const dock = maps.get("town-docks")!.boatDocks[0]!;
    Object.assign(p, { zone: "town-docks", x: dock.x + dock.w / 2, y: dock.y + dock.h / 2 });
    expect(m.enterBoat("boat-test")).toBe(true);
    m.setIntent("boat-test", { dx: 1, dy: 0 });
    for (let i = 0; i < 80 && p.x < 1_000; i++) m.tick([["boat-test", p]], 50);
    m.setIntent("boat-test", { dx: 0, dy: -1 });
    for (let i = 0; i < 80 && p.y > 260; i++) m.tick([["boat-test", p]], 50);
    expect(p).toMatchObject({ zone: "town-docks", boating: true });
    expect(m.fishingZone("boat-test")).toBe("nearshore");
  });

  it("จุดเกิดไม่มีจริง → error ตอนบูต", () => {
    expect(() => createMovement(maps, P, { zone: "dev-sandbox", spawn: "nope" })).toThrow();
  });

  it("#212 เรือพาย: ขึ้นที่ท่า ขับเฉพาะน้ำ ลงได้เฉพาะท่า และคืนที่ปลอดภัย", () => {
    const water = Array(8 * 8).fill(0);
    for (let x = 2; x <= 5; x++) water[3 * 8 + x] = 1;
    const map = parseTiledMap("boat-test", {
      width: 8,
      height: 8,
      tilewidth: 32,
      tileheight: 32,
      infinite: false,
      layers: [
        { name: "Ground", type: "tilelayer", width: 8, height: 8, data: Array(64).fill(1) },
        { name: "Water", type: "tilelayer", width: 8, height: 8, data: water },
        { name: "Collision", type: "tilelayer", width: 8, height: 8, data: Array(64).fill(0) },
        { name: "Zones", type: "objectgroup", objects: [
          { id: 1, name: "start", type: "spawn", x: 96, y: 112 },
          { id: 2, name: "dock", type: "boatDock", x: 64, y: 96, width: 128, height: 32 },
          { id: 3, name: "offshore", type: "fishingZone", x: 96, y: 96, width: 96, height: 32, properties: [{ name: "kind", type: "string", value: "offshore" }] },
        ] },
      ],
    });
    const m = createMovement(new Map([["boat-test", map]]), P, { zone: "boat-test", spawn: "start" });
    const p = mk();
    m.spawn(p, "a");
    expect(m.enterBoat("a")).toBe(true);
    expect(p.boating).toBe(true);
    expect(m.fishingZone("a")).toBe("offshore");
    m.setIntent("a", { dx: 1, dy: 0 });
    m.tick([["a", p]], 500);
    expect(p.x).toBeGreaterThan(96);
    m.setIntent("a", { dx: 0, dy: 0 });
    m.tick([["a", p]], 50);
    expect(m.exitBoat("a")).toBe(true);
    expect(p.boating).toBe(false);
    expect(m.returnToDock("a")).toBe(true);
    p.boating = true;
    expect(m.resetBoatsToDock()).toBe(1);
    expect(p.boating).toBe(false);
  });

  it("#212 ผู้เล่น 2 คนใช้เรือคนละลำ ไม่ขโมยล็อกและ sync state แยกกัน", () => {
    const water = Array(8 * 8).fill(0);
    for (let x = 2; x <= 5; x++) water[3 * 8 + x] = 1;
    const map = parseTiledMap("boat-test-2", {
      width: 8,
      height: 8,
      tilewidth: 32,
      tileheight: 32,
      infinite: false,
      layers: [
        { name: "Ground", type: "tilelayer", width: 8, height: 8, data: Array(64).fill(1) },
        { name: "Water", type: "tilelayer", width: 8, height: 8, data: water },
        { name: "Collision", type: "tilelayer", width: 8, height: 8, data: Array(64).fill(0) },
        { name: "Zones", type: "objectgroup", objects: [
          { id: 1, name: "start", type: "spawn", x: 96, y: 112 },
          { id: 2, name: "dock", type: "boatDock", x: 64, y: 96, width: 128, height: 32 },
        ] },
      ],
    });
    const m = createMovement(new Map([["boat-test-2", map]]), P, { zone: "boat-test-2", spawn: "start" });
    const a = mk(), b = mk();
    m.spawn(a, "a");
    m.spawn(b, "b");
    Object.assign(a, { x: 96, y: 112 });
    Object.assign(b, { x: 112, y: 112 });
    expect(m.enterBoat("a")).toBe(true);
    expect(m.enterBoat("b")).toBe(true);
    m.setIntent("a", { dx: 1, dy: 0 });
    m.setIntent("b", { dx: -1, dy: 0 });
    m.tick([["a", a], ["b", b]], 250);
    expect(a.boating).toBe(true);
    expect(b.boating).toBe(true);
    expect(a.x).not.toBe(b.x);
    expect([...m.boats()].map(([id]) => id).sort()).toEqual(["a", "b"]);
  });

  it("#212 เรือข้ามช่องต่อไปอีกแมปและตกปลาได้ ก่อน reset/ออกจากโลกโดยไม่ค้างในน้ำ", () => {
    const makeMap = (id: string, side: "E" | "W") => {
      const water = Array(64).fill(0);
      for (let y = 2; y <= 5; y++) {
        for (let x = side === "E" ? 2 : 0; x <= (side === "E" ? 7 : 4); x++) water[y * 8 + x] = 1;
      }
      return parseTiledMap(id, {
        width: 8,
        height: 8,
        tilewidth: 32,
        tileheight: 32,
        infinite: false,
        layers: [
          { name: "Ground", type: "tilelayer", width: 8, height: 8, data: Array(64).fill(1) },
          { name: "Water", type: "tilelayer", width: 8, height: 8, data: water },
          { name: "Collision", type: "tilelayer", width: 8, height: 8, data: Array(64).fill(0) },
          { name: "Zones", type: "objectgroup", objects: [
            ...(side === "E"
              ? [
                  { id: 1, name: "start", type: "spawn", x: 192, y: 128 },
                  { id: 2, name: "dock", type: "boatDock", x: 128, y: 64, width: 128, height: 128 },
                  { id: 3, name: "east", type: "edge", x: 224, y: 64, width: 32, height: 128 },
                ]
              : [
                  { id: 1, name: "west", type: "edge", x: 0, y: 64, width: 32, height: 128 },
                  { id: 2, name: "shore", type: "fishingZone", x: 32, y: 64, width: 96, height: 128, properties: [{ name: "kind", type: "string", value: "nearshore" }] },
                ]),
          ] },
        ],
      });
    };
    const a = makeMap("boat-a", "E");
    const b = makeMap("boat-b", "W");
    const route = new Map([[a.id, a], [b.id, b]]);
    connectWorld("boat-world", { maps: [{ fileName: "boat-a.tmj", x: 0, y: 0 }, { fileName: "boat-b.tmj", x: 256, y: 0 }] }, route);
    expect(a.edges[0]?.to).toEqual({ map: "boat-b", dx: -256, dy: 0 });
    const m = createMovement(route, P, { zone: "boat-a", spawn: "start" });
    const p = mk();
    m.spawn(p, "captain");
    expect(m.enterBoat("captain")).toBe(true);
    m.setIntent("captain", { dx: 1, dy: 0 });
    for (let i = 0; i < 80 && p.zone !== "boat-b"; i++) m.tick([["captain", p]], 50);
    expect(p).toMatchObject({ zone: "boat-b" });
    for (let i = 0; i < 20 && !m.fishingZone("captain"); i++) m.tick([["captain", p]], 50);
    expect(m.fishingZone("captain")).toBe("nearshore");
    expect(m.resetBoatsToDock()).toBe(1);
    expect(p).toMatchObject({ zone: "boat-a", boating: false });
    m.remove("captain");
    expect(m.locate("captain")).toBeNull();
    expect([...m.boats()]).toHaveLength(0);
  });

  it("#212 เรือรองรับทิศ 8 ทิศสำหรับ sprite sheet", () => {
    const water = Array(8 * 8).fill(0);
    for (let x = 2; x <= 5; x++) water[3 * 8 + x] = 1;
    const map = parseTiledMap("boat-directions", {
      width: 8,
      height: 8,
      tilewidth: 32,
      tileheight: 32,
      infinite: false,
      layers: [
        { name: "Ground", type: "tilelayer", width: 8, height: 8, data: Array(64).fill(1) },
        { name: "Water", type: "tilelayer", width: 8, height: 8, data: water },
        { name: "Collision", type: "tilelayer", width: 8, height: 8, data: Array(64).fill(0) },
        { name: "Zones", type: "objectgroup", objects: [
          { id: 1, name: "start", type: "spawn", x: 96, y: 112 },
          { id: 2, name: "dock", type: "boatDock", x: 64, y: 96, width: 128, height: 32 },
        ] },
      ],
    });
    const m = createMovement(new Map([["boat-directions", map]]), P, { zone: "boat-directions", spawn: "start" });
    const p = mk();
    m.spawn(p, "a");
    m.enterBoat("a");
    const cases = [
      [{ dx: 0, dy: -1 }, "up"],
      [{ dx: 1, dy: -1 }, "up-right"],
      [{ dx: 1, dy: 0 }, "right"],
      [{ dx: 1, dy: 1 }, "down-right"],
      [{ dx: 0, dy: 1 }, "down"],
      [{ dx: -1, dy: 1 }, "down-left"],
      [{ dx: -1, dy: 0 }, "left"],
      [{ dx: -1, dy: -1 }, "up-left"],
    ] as const;
    for (const [intent, facing] of cases) {
      m.setIntent("a", intent);
      m.tick([["a", p]], 50);
      const boat = [...m.boats()].find(([id]) => id === "a")?.[1];
      expect((boat as typeof boat & { boatFacing?: string })?.boatFacing).toBe(facing);
    }
  });

  it("โดนหวด: กระเด็น 1 ช่อง · ชนรั้วหยุดชิดรั้ว · ปลายทางเป็นประตู = ไม่กระเด็น · ช้าลงถึงเวลาที่กำหนด", () => {
    const m = createMovement(maps, P, { zone: "dev-sandbox", spawn: "start" });
    const p = mk();
    m.spawn(p, "a");
    // ที่โล่ง: กระเด็นขวา 1 ช่องเต็ม
    Object.assign(p, { x: 144, y: 320 });
    expect(m.knockback("a", "right", 1)).toBe(true);
    expect({ x: p.x, y: p.y }).toEqual({ x: 176, y: 320 });
    // รั้ว (y 384–416) อยู่ใต้: ยืน y=380 กระเด็นลง → หยุดชิดรั้ว ไม่ทะลุ
    Object.assign(p, { x: 144, y: 380 });
    m.knockback("a", "down", 1);
    expect(p.y).toBeLessThanOrEqual(384);
    // ใต้ประตู (ประตู x 320–352, y 224–240): ยืน y=272 กระเด็นขึ้นไปทับประตู → ไม่ขยับ (กันวาร์ปเข้าบ้าน)
    Object.assign(p, { x: 336, y: 272 });
    expect(m.knockback("a", "up", 1)).toBe(false);
    expect({ x: p.x, y: p.y, zone: p.zone }).toEqual({ x: 336, y: 272, zone: "dev-sandbox" });
    // ช้า 50% ถึง t=1000: เดิน 50 ms ได้ครึ่งเดียว · หลังหมดเวลากลับปกติ
    Object.assign(p, { x: 144, y: 320 });
    m.slow("a", 0.5, 1000);
    m.setIntent("a", { dx: 1, dy: 0 });
    m.tick([["a", p]], 50, 500);
    const slowDx = p.x - 144;
    m.tick([["a", p]], 50, 1000);
    expect(p.x - 144 - slowDx).toBeCloseTo(slowDx * 2);
  });
});
