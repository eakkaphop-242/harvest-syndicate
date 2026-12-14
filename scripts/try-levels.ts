/**
 * ลองระบบชั้นสูง-ต่ำ (มติผังเมือง 2026-12-14) — ไม่ต้องเปิด server/DB
 *   pnpm try:levels
 * เดินจริงด้วย createMovement บนแมป dev-bridge: ข้ามสะพาน / ลอดใต้สะพาน / หวดข้ามชั้น
 */
import { standingTile, type GameMap } from "../src/shared/tilemap.js";
import { findTarget } from "../src/server/modules/crime/service.js";
import { loadMaps } from "../src/server/modules/movement/maps.js";
import { createMovement } from "../src/server/modules/movement/service.js";

const maps = loadMaps(undefined, { includeDev: true });
const map: GameMap = maps.get("dev-bridge")!;
const P = { speedTilesPerSec: 4, hitbox: { w: 20, h: 12 } }; // ค่าทดสอบ
type Who = { zone: string; x: number; y: number; facing: "up" | "down" | "left" | "right"; moving: boolean; away: boolean; level?: 0 | 1 };
let fail = 0;
const check = (label: string, ok: boolean, got: string) => { if (!ok) fail++; console.log(`${ok ? "✅" : "❌"} ${label} — ${got}`); };

function walk(spawn: string, dx: -1 | 0 | 1, dy: -1 | 0 | 1, ticks: number) {
  const m = createMovement(maps, P, { zone: "dev-bridge", spawn });
  const p: Who = { zone: "", x: 0, y: 0, facing: "down", moving: false, away: false };
  m.spawn(p, "a");
  m.setIntent("a", { dx, dy });
  const trail: string[] = [];
  for (let i = 0; i < ticks; i++) {
    m.tick([["a", p]], 50);
    const t = standingTile(map, p), s = `(${t.tx},${t.ty})ชั้น${p.level}`;
    if (trail.at(-1) !== s) trail.push(s);
  }
  return { p, trail };
}

const over = walk("start", 1, 0, 80);
console.log(`\nข้ามสะพาน: ${over.trail.join(" → ")}`);
check("ขึ้นสะพานแล้วลงอีกฝั่ง", over.trail.some((s) => s.endsWith("ชั้น1")) && over.p.level === 0 && over.p.x > 10 * 32, `จบที่ ${over.trail.at(-1)}`);

const under = walk("under", 0, 1, 50);
console.log(`\nลอดใต้สะพาน: ${under.trail.join(" → ")}`);
check("ลอดใต้สะพานทะลุอีกฝั่ง อยู่ชั้น 0 ตลอด", under.trail.every((s) => s.endsWith("ชั้น0")) && under.p.y > 6 * 32, `จบที่ ${under.trail.at(-1)}`);

const edge = walk("onBridge", 0, 1, 40);
check("เดินตกขอบสะพานไม่ได้", edge.p.level === 1 && edge.p.y === 5 * 32, `จบที่ ${edge.trail.at(-1)}`);

const at = (tx: number, level: 0 | 1) => ({ zone: "dev-bridge", x: (tx + 0.5) * 32, y: 5 * 32, level, facing: "right" as const });
const hit = (a: 0 | 1, b: 0 | 1) => findTarget(map, [[1, at(5, a)], [2, at(6, b)]], { tx: 6, ty: 4 }, 1, at(5, a));
check("คนใต้สะพานหวดคนบนสะพาน", hit(0, 1) === null, hit(0, 1) ? "โดน" : "ไม่โดน");
check("อยู่บนสะพานด้วยกัน หวดกันได้", hit(1, 1) === 2, hit(1, 1) ? "โดน" : "ไม่โดน");

console.log(fail ? `\n${fail} ข้อไม่ผ่าน` : "\nผ่านทั้งหมด");
process.exit(fail ? 1 : 0);
