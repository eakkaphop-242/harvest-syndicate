/**
 * ลองชุดเริ่มต้นตอนสร้างตัวละคร (#78) — `pnpm try:starter`
 * DB ในหน่วยความจำ + แมป dev-sandbox (มี 2 แปลง) + API บัญชีจริง (ล็อกอิน dev) บนพอร์ตสุ่ม · ไม่ต้องเปิด server/DB
 * ⚠️ พรวน/หว่านท้ายสคริปต์ใช้กติกาตัวแทน (stand-in-rules.ts) (การโตเป็นของจริง #51)
 */
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";
import { BALANCE } from "../src/shared/balance-config.js";
import { DEFAULT_CHARACTER_APPEARANCE } from "../src/shared/protocol.js";
import { withTx } from "../src/server/db/tx.js";
import { createMemoryDb } from "../src/server/db/memory-db.js";
import { weatherDays } from "../src/server/db/schema/index.js";
import { createAccounts } from "../src/server/modules/account/service.js";
import { grantStarterKit, type StarterDeps } from "../src/server/modules/account/starter.js";
import { createFarm } from "../src/server/modules/farm/service.js";
import { standInFarmRules } from "../src/server/modules/farm/stand-in-rules.js";
import { loadMaps } from "../src/server/modules/movement/maps.js";
import { calendar, lastCutoff, REAL_DAY_MS } from "../src/server/modules/world/clock.js";

const { db, close } = await createMemoryDb();
const maps = loadMaps(undefined, { includeDev: true });
const EPOCH = lastCutoff(Date.now());
let now = EPOCH + 60_000; // ปี 1 เดือน 1 (ใบไม้ผลิ)
const farm = createFarm({ maps, rules: standInFarmRules(), world: { epoch: EPOCH, worldSeed: 1 } });
await db.insert(weatherDays).values([0, 1, 2, 3, 4].map((day) => ({ day, kind: "sunny" as const })));
const starter: StarterDeps = { seasonAt: (t) => calendar(t, EPOCH).season, assignPlot: (tx, id, z) => farm.assignPlotTx(tx, id, z), zone: "dev-sandbox" };
const acc = createAccounts({
  db: () => db,
  now: () => now,
  config: { redirectUris: [], allowedOrigins: [], trustProxy: false, sessionTtlDays: 30, devLogin: true, nameMin: 2, nameMax: 16, deleteCooldownHours: 0 },
  onCharacterCreated: async (tx, id, t) => void (await grantStarterKit(tx, starter, id, t)),
});
const app = express(); const api = express.Router(); acc.routes(api); app.use("/api", api);
const server = createServer(app);
await new Promise<void>((r) => server.listen(0, r));
const base = `http://localhost:${(server.address() as AddressInfo).port}/api`;

const call = async (t: string, method: string, path: string, body?: object) =>
  (await (await fetch(`${base}${path}`, { method, headers: { authorization: `Bearer ${t}`, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined })).json()) as any;
const login = async (devId: string) => (await call("", "POST", "/auth/dev-login", { devId })).token as string;
type Char = { name: string; cash: number; plots: { plot: string }[]; backpack: { slot: number; itemId: string; qty: number }[] };
const me = async (t: string) => (await call(t, "GET", "/character")).character as Char;
const show = (c: Char) => `เงิน ${c.cash} · แปลง ${c.plots.map((p) => p.plot).join(",") || "ไม่มี"} · ${c.backpack.map((b) => `[${b.slot}] ${b.itemId}${b.qty > 1 ? ` ×${b.qty}` : ""}`).join(" ")}`;

let pass = 0, fail = 0;
const check = (label: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  ok ? pass++ : fail++;
  console.log(`${ok ? "✅" : "❌"} ${label.padEnd(46)} ${typeof got === "string" ? got : JSON.stringify(got)}${ok ? "" : `   (ควรได้ ${JSON.stringify(want)})`}`);
};

console.log(`ชุดเริ่มต้นตามมติ #64: เครื่องมือไม้ 5 ชิ้น + เมล็ดช่อง ${BALANCE.starter.seedSlot} ×${BALANCE.starter.seedCount} + เงิน ${BALANCE.starter.coins}\n`);

const a = await login("a");
await call(a, "POST", "/character", { name: "แดง", appearance: DEFAULT_CHARACTER_APPEARANCE });
const red = await me(a);
console.log(`แดง: ${show(red)}`);
check("1) แดงได้เงิน 50", red.cash, 50);
check("2) เครื่องมือไม้ครบชุด ช่องละ 1 ชิ้น", red.backpack.slice(0, 5).map((b) => `${b.itemId}×${b.qty}`), ["tool.hoe.wood×1", "tool.wateringCan.wood×1", "tool.axe.wood×1", "tool.pickaxe.wood×1", "tool.scythe.wood×1"]);
check("3) เมล็ดช่องเร็วของฤดูนี้ (ใบไม้ผลิ) 8 เมล็ด", `${red.backpack[5]!.itemId}×${red.backpack[5]!.qty}`, "seed.spring.fast×8");
check("4) แดงได้แปลง 1", red.plots.map((p) => p.plot), ["1"]);

now = EPOCH + 3 * REAL_DAY_MS + 60_000; // วันจริงที่ 4 = ฤดูร้อน
const b = await login("b");
await call(b, "POST", "/character", { name: "ดำ", appearance: DEFAULT_CHARACTER_APPEARANCE });
const black = await me(b);
console.log(`ดำ (สร้างตอนฤดูร้อน): ${show(black)}`);
check("5) สร้างตอนฤดูร้อน → เมล็ดฤดูร้อน", black.backpack[5]!.itemId, "seed.summer.fast");
check("6) ดำได้แปลง 2", black.plots.map((p) => p.plot), ["2"]);

const c = await login("c");
check("7) แปลงเต็ม → ยังสร้างตัวละครได้", (await call(c, "POST", "/character", { name: "ขาว", appearance: DEFAULT_CHARACTER_APPEARANCE })).ok, true);
const white = await me(c);
check("8) …ได้ของครบแต่ไม่มีแปลง", [white.cash, white.backpack.length, white.plots.length], [50, 6, 0]);

const redId = (await call(a, "GET", "/auth/me")).character.id as number;
const again = await withTx(db, (tx) => grantStarterKit(tx, starter, redId, now));
const red2 = await me(a);
check("9) แจกซ้ำ → ไม่ได้เพิ่ม", [again.granted, red2.cash, red2.backpack.length], [false, 50, 6]);

check("10) ลบตัวละครแดง", (await call(a, "DELETE", "/character")).ok, true);
await call(c, "DELETE", "/character");
await call(c, "POST", "/character", { name: "ขาวใหม่", appearance: DEFAULT_CHARACTER_APPEARANCE });
const white2 = await me(c);
console.log(`ขาว (ลบแล้วสร้างใหม่หลังแดงลบ): ${show(white2)}`);
check("11) ลบแล้วแปลงคืน → คนที่สร้างใหม่ได้แปลง 1", white2.plots.map((p) => p.plot), ["1"]);
check("12) สร้างใหม่ได้ชุดใหม่ (เงินไม่ทบของเก่า)", [white2.cash, white2.backpack.length], [50, 6]);

// ใช้ของในชุดได้จริง: ยืนหน้าช่อง (2,6) ในแปลง 1 หันขึ้น → พรวน แล้วหว่านเมล็ดจากชุด
const whiteId = (await call(c, "GET", "/auth/me")).character.id as number;
const body = { zone: "dev-sandbox", x: 2 * 32 + 16, y: 8 * 32, facing: "up" as const };
const act = (action: "till" | "plant", itemId?: string) =>
  farm.act(db, action, { playerId: whiteId, body, tileX: 2, tileY: 6, itemId }, (now += 1000)).then(() => "ok", (e) => e.code);
check("13) พรวนในแปลงตัวเอง", await act("till"), "ok");
check("14) หว่านเมล็ดจากชุดเริ่มต้น", await act("plant", white2.backpack[5]!.itemId), "ok");
check("15) เมล็ดในกระเป๋าลดเหลือ 7", (await me(c)).backpack.find((x) => x.itemId.startsWith("seed."))?.qty, 7);

server.close();
await close();
console.log(`\nผล: ผ่าน ${pass}/${pass + fail}`);
process.exit(fail ? 1 : 0);
