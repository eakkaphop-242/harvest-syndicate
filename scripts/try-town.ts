/**
 * ลองเมืองแบบชิ้นแมป + ล็อตอาคาร (มติผังเมืองข้อ 2) — ไม่ต้องเปิด server/DB
 *   pnpm try:town
 * อ่าน dev-town.world + dev-buildings.json จริง (แก้ไฟล์แล้วรันใหม่จะเห็นผังเปลี่ยน) แล้วเดินข้ามชิ้น เข้าร้าน ย้ายร้าน
 */
import { standingTile, tileSolid, type GameMap } from "../src/shared/tilemap.js";
import { loadMaps } from "../src/server/modules/movement/maps.js";
import { createMovement } from "../src/server/modules/movement/service.js";

const maps = loadMaps(undefined, { includeDev: true });
const m = createMovement(maps, { speedTilesPerSec: 4, hitbox: { w: 20, h: 12 } }, { zone: "dev-town-plaza", spawn: "start" }); // ค่าทดสอบ
const kinds = { "dev-shop": { sprite: "seed-shop", size: [5, 3] as [number, number], room: "dev-room" } };
const p = { zone: "", x: 0, y: 0, facing: "down" as const, moving: false, away: false, level: 0 as const };
m.spawn(p, "a");
let fail = 0;
const check = (label: string, ok: boolean) => { if (!ok) fail++; console.log(`${ok ? "✅" : "❌"} ${label} — อยู่ ${p.zone} (${(p.x / 32).toFixed(1)}, ${(p.y / 32).toFixed(1)})`); };
const go = (dx: -1 | 0 | 1, dy: -1 | 0 | 1, done: () => boolean) => {
  m.setIntent("a", { dx, dy });
  for (let i = 0; i < 200 && !done(); i++) m.tick([["a", p]], 50);
  return done();
};

/** # อาคาร · D ประตู · _ ล็อตว่าง · = ช่องต่อ (x = ยังไม่มีชิ้นมาต่อ) · @ ผู้เล่น */
function draw(map: GameMap) {
  const me = standingTile(map, p);
  for (let ty = 0; ty < map.rows; ty++) {
    let row = "";
    for (let tx = 0; tx < map.cols; tx++) {
      const x = (tx + 0.5) * 32, y = (ty + 0.5) * 32;
      const inside = (r: { x: number; y: number; w: number; h: number }) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
      const e = map.edges.find(inside);
      const door = [...map.built.values()].some((b) => b.door && Math.floor(b.door.x / 32) === tx && Math.floor(b.door.y / 32) === ty);
      row += p.zone === map.id && me.tx === tx && me.ty === ty ? "@" : door ? "D" : tileSolid(map, { tx, ty }) ? "#" : e ? (e.to ? "=" : "x") : [...map.lots.values()].some(inside) ? "_" : "·";
    }
    console.log("   " + row);
  }
}
const town = () => { console.log("\nผังเมือง (ลานบนต่อกับจัตุรัส)"); draw(maps.get("dev-town-civic")!); draw(maps.get("dev-town-plaza")!); console.log(""); };

town();
check("เดินขึ้นข้ามช่องต่อ → ลานราชการ", go(0, -1, () => p.zone === "dev-town-civic"));
check("เดินกลับลงมา → จัตุรัส", go(0, 1, () => p.zone === "dev-town-plaza"));
p.x = 4.5 * 32; p.y = 8 * 32;
check("เดินเข้าประตูร้าน → ห้องข้างใน", go(0, -1, () => p.zone === "dev-room"));
m.setLot(kinds, "dev-town-plaza", "shop-1", null);
m.setLot(kinds, "dev-town-plaza", "shop-2", "dev-shop");
check("ย้ายร้านไปล็อตขวาขณะมีคนอยู่ข้างใน แล้วเดินออก → โผล่หน้าร้านที่ใหม่", go(0, 1, () => p.zone === "dev-town-plaza") && Math.floor(p.x / 32) === 15);
town();
console.log(fail ? `${fail} ข้อไม่ผ่าน` : "ผ่านทั้งหมด");
process.exit(fail ? 1 : 0);
