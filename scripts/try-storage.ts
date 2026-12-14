/**
 * ลองย้ายของ (#202) — `pnpm try:storage`
 * กระเป๋า ↔ Silo / Barn / ตู้เย็น / Shipping Bin ผ่าน server จริง (DB ในหน่วยความจำ · แมป dev-sandbox + dev-house · จำลองเวลา)
 */
import { eq } from "drizzle-orm";
import { inventoryItems, players } from "../src/server/db/schema/index.js";
import { withTx } from "../src/server/db/tx.js";
import { createStorage, listStores } from "../src/server/modules/inventory/storage.js";
import { cutShippingBin } from "../src/server/modules/market/shipping-bin.js";
import { loadMaps } from "../src/server/modules/movement/maps.js";
import { BIN_PERIOD_MS } from "../src/server/modules/world/clock.js";
import { HOUR, MIN, ZONE, checker, openTryFarm } from "./lib/try-kit.js";

const { check, done } = checker();
const g = await openTryFarm();
try {
  const CROP = "crop.spring.fast", storage = createStorage({ maps: loadMaps(undefined, { includeDev: true }), farm: g.farm });
  let now = g.epoch + HOUR;
  const spot = { silo: [ZONE, 1, 2], barn: [ZONE, 4, 2], bin: [ZONE, 1, 10], neighbour: [ZONE, 14, 6], fridge: ["dev-house", 1, 1] } as const;
  const at = (s: keyof typeof spot) => { const [zone, x, y] = spot[s]; return { playerId: g.playerId, body: { zone, x: x * 32 + 16, y: (y + 2) * 32, facing: "up" as const }, tileX: x, tileY: y }; };
  const code = (p: Promise<unknown>) => p.then(() => "ok", (e) => e.code ?? String(e));
  const put = (s: keyof typeof spot, slot: number, itemId: string, qty: number) => code(storage.deposit(g.db, { ...at(s), slot, itemId, qty }, now));
  const stores = () => listStores(g.db, g.playerId, now);
  const take = async (s: "silo" | "barn" | "fridge" | "bin", qty: number) => code(storage.withdraw(g.db, { ...at(s), id: (await stores())[s === "bin" ? "shippingBin" : s].items[0]?.id ?? 1, qty }, now));
  const show = async (label: string) => {
    const bag = (await g.db.select().from(inventoryItems).where(eq(inventoryItems.playerId, g.playerId))).filter((r) => r.container === "backpack");
    const s = await stores(), n = (xs: { qty: number }[]) => xs.reduce((a, r) => a + r.qty, 0);
    console.log(`   ${label}: กระเป๋า ${n(bag)} · Silo ${n(s.silo.items)}/${s.silo.limit} · Barn ${n(s.barn.items)}/${s.barn.limit} · ตู้เย็น ${n(s.fridge.items)}/${s.fridge.limit} · Bin ${n(s.shippingBin.items)}`);
  };
  await g.db.insert(inventoryItems).values([
    ...[0, 1, 2].map((slot) => ({ playerId: g.playerId, container: "backpack" as const, slot, itemId: CROP, qty: 30, star: 3 + (slot % 3), agedAt: new Date(now) })),
    { playerId: g.playerId, container: "backpack", slot: 3, itemId: "tool.hoe.wood", qty: 1 },
  ]);

  console.log("1) ฝาก"); await show("เริ่ม");
  check("ผัก 30 ชิ้นเข้า Silo", (await put("silo", 0, CROP, 30)) === "ok");
  check("ฝากอีก 21 = เกิน 50 ชิ้น ไม่รับ", (await put("silo", 1, CROP, 21)) === "inventory.store_full");
  check("ผัก 10 ชิ้นเข้าตู้เย็น · จอบเข้า Barn", (await put("fridge", 1, CROP, 10)) === "ok" && (await put("barn", 3, "tool.hoe.wood", 1)) === "ok");
  check("ผักเข้า Barn ไม่ได้", (await put("barn", 1, CROP, 1)) === "inventory.wrong_store");
  check("Silo ของแปลงข้าง ๆ ใช้ไม่ได้", (await put("neighbour", 1, CROP, 1)) === "farm.no_permission");
  check("ยืนไกลจาก Silo ฝากไม่ได้", (await code(storage.deposit(g.db, { ...at("silo"), body: at("bin").body, slot: 1, itemId: CROP, qty: 1 }, now))) === "farm.out_of_range");
  await show("หลังฝาก");

  console.log("\n2) Shipping Bin");
  check("หยอด 20 ชิ้น แล้วเปลี่ยนใจเอาคืน 5", (await put("bin", 1, CROP, 20)) === "ok" && (await take("bin", 5)) === "ok");
  await show("ก่อนตัดรอบ");
  await withTx(g.db, (tx) => cutShippingBin(tx, 1, new Date(g.epoch + BIN_PERIOD_MS), { seasonAt: () => "spring" }));
  now = g.epoch + BIN_PERIOD_MS + MIN;
  const [p] = await g.db.select().from(players).where(eq(players.id, g.playerId));
  await show("หลังตัดรอบ");
  check(`ขาย 15 ชิ้นได้เงิน ${p!.cash} แล้วเอาคืนไม่ได้`, p!.cash > 0 && (await take("bin", 1)) === "farm.no_item");

  console.log("\n3) ผ่านไป 50 ชม.");
  now = g.epoch + 51 * HOUR;
  const s = await stores();
  const word = { fresh: "สด", downgraded: "ลดดาวแล้ว", rotten: "เน่า" } as Record<string, string>;
  console.log(`   Silo ${s.silo.items[0]!.star}★ ${word[s.silo.items[0]!.freshness]} · ตู้เย็น ${s.fridge.items[0]!.star}★ ${word[s.fridge.items[0]!.freshness]}`);
  check("ผักใน Silo ลดดาว · ในตู้เย็นยังสด", s.silo.items[0]!.freshness === "downgraded" && s.fridge.items[0]!.freshness === "fresh");
  check("ถอนจากตู้เย็นกลับกระเป๋าได้", (await take("fridge", 10)) === "ok");
} finally {
  await g.close();
}
process.exit(done());
