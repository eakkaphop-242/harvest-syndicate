/**
 * ลองกระเป๋า (#77) — `pnpm try:backpack`
 * ส่วน 1–2 เรียกสูตรจริงใน `src/shared/inventory.ts` แล้ววาดช่องกระเป๋า · ส่วน 3 ปลูก–เก็บ–กวาดต้นเหี่ยวผ่าน server จริง (DB ในหน่วยความจำ)
 */
import { asc, eq } from "drizzle-orm";
import { BALANCE } from "../src/shared/balance-config.js";
import { addToBackpack, backpackSlots, storeCapacity, upgradePrice, type Stack } from "../src/shared/inventory.js";
import { inventoryItems } from "../src/server/db/schema/index.js";
import { HOUR, MIN, PLOT_TILES, checker, openTryFarm, seeded } from "./lib/try-kit.js";

const { check, done } = checker();
type Row = Pick<Stack, "itemId" | "star" | "rotten" | "count">;
const NAME: Record<string, string> = { crop: "ผัก", seed: "เมล็ด", tool: "เครื่องมือ", fertilizer: "ปุ๋ย" };
const show = (s: Row | null) => (s ? `[${NAME[s.itemId.split(".")[0]!]}${s.rotten ? "เน่า" : s.star ? ` ${s.star}★` : ""} ×${s.count}]` : "[ ]");
const draw = (label: string, slots: (Row | null)[]) => console.log(`   ${label}\n      ${slots.map(show).join(" ")}`);

console.log("1) ความจุ");
check("กระเป๋า 12 → 24 → 36 ช่อง ราคา 3,000 / 12,000 แล้วตัน", [0, 1, 2].map(backpackSlots).join("/") === "12/24/36" && [0, 1, 2].map(upgradePrice).join("/") === "3000/12000/");
check("Silo/Barn อย่างละ 50 ชิ้น (Demo อัปเกรดไม่ได้)", storeCapacity("silo", 3) === 50 && storeCapacity("barn") === 50);

console.log("\n2) รวมกอง");
let slots: (Stack | null)[] = [];
const put = (s: Partial<Stack> & { itemId: string; count: number }) => {
  const r = addToBackpack(slots, { star: null, rotten: false, agedHours: 0, ...s }, 0);
  slots = r.slots;
  return r.overflow;
};
const FAST = "crop.spring.fast";
put({ itemId: "tool.hoe.wood", count: 1 }); put({ itemId: "tool.axe.wood", count: 1 }); put({ itemId: "seed.spring.fast", count: 8 });
put({ itemId: FAST, star: 3, count: 20 }); put({ itemId: FAST, star: 3, count: 15, agedHours: 10 }); put({ itemId: FAST, star: 4, count: 5 });
draw("จอบ + ขวาน + เมล็ด 8 + ผัก 3★ 20+15 + ผัก 4★ 5", slots);
check("ผัก 3★ 35 ชิ้น = กองเต็ม 30 + กองใหม่ 5 · 4★ แยกช่อง", slots[3]!.count === 30 && slots[4]!.count === 5 && slots[5]!.star === 4);
check("กองที่รวมแล้วใช้อายุชิ้นที่เก่าที่สุด (10 ชม.)", slots[3]!.agedHours === 10);
slots[4]!.agedHours = 24;
put({ itemId: FAST, star: 3, count: 2 });
draw("กองเศษค้างไว้ 24 ชม. (ลดดาวแล้ว) แล้วเก็บผักสด 3★ เพิ่ม 2", slots);
check("ผักสดไม่ไปรวมกับกองที่เริ่มเสีย", slots[4]!.count === 5 && slots[6]!.count === 2);
const over = put({ itemId: "crop.spring.long", star: 1, count: 160 });
draw("ยัดผักอีกชนิด 160 ชิ้น (เหลือ 5 ช่อง = 150)", slots);
check("ใส่ได้ 150 ล้น 10", over?.count === 10);

console.log("\n3) ผ่าน server: กติกาจริงทุกตัว (Stamina · โต · ดาว · กระเป๋า)");
const g = await openTryFarm(seeded(1));
try {
  const bag = () => g.db.select().from(inventoryItems).where(eq(inventoryItems.playerId, g.playerId)).orderBy(asc(inventoryItems.slot));
  const drawBag = async (label: string) => draw(label, (await bag()).map((r) => ({ itemId: r.itemId, star: r.star as Stack["star"], rotten: r.rotten, count: r.qty })));
  const go = (a: Parameters<typeof g.act>[0], x: number, y: number, at: number, item?: string) => g.act(a, x, y, at, item).then(() => "ok", (e) => e.code ?? String(e));
  await g.db.insert(inventoryItems).values([
    { playerId: g.playerId, container: "backpack", slot: 0, itemId: "seed.spring.fast", qty: 8 },
    { playerId: g.playerId, container: "backpack", slot: 1, itemId: "seed.spring.long", qty: 2 },
  ]);
  let now = g.epoch + HOUR;
  const fast = PLOT_TILES.slice(0, 8), long = PLOT_TILES.slice(8, 10);
  for (const [x, y] of fast) { await go("till", x, y, (now += 600)); await go("water", x, y, (now += 600)); await go("plant", x, y, (now += 600), "seed.spring.fast"); }
  for (const [x, y] of long) { await go("till", x, y, (now += 600)); await go("plant", x, y, (now += 600), "seed.spring.long"); } // ไม่รด → ไม่โต
  now += BALANCE.crops.slots.fast.growRealMinutes * MIN;
  const got = [];
  for (const [x, y] of fast) got.push(await go("harvest", x, y, (now += 600)));
  await drawBag("เก็บผัก 8 ต้น");
  const crops = (await bag()).filter((r) => r.itemId.startsWith("crop."));
  check("เก็บได้ครบ 8 ต้น แยกกองตามดาว", got.every((c) => c === "ok") && new Set(crops.map((r) => r.star)).size === crops.length && crops.reduce((a, r) => a + r.qty, 0) >= 8);

  now = g.epoch + BALANCE.calendar.monthsPerSeason * 24 * HOUR + BALANCE.crops.seasonChangeGraceRealHours * HOUR;
  const swept = [];
  for (const [x, y] of long) swept.push(await go("harvest", x, y, (now += 600)));
  await drawBag("ข้ามฤดู 24 ชม. แล้วกวาดต้นเหี่ยว 2 ต้น");
  const rotten = (await bag()).filter((r) => r.itemId === "crop.spring.long" && r.rotten);
  check("ต้นเหี่ยว 2 ต้น = ผักเน่า 2 ชิ้น กองเดียว", swept.every((c) => c === "ok") && rotten.length === 1 && rotten[0]!.qty === 2);
  await g.db.insert(inventoryItems).values({ playerId: g.playerId, container: "backpack", slot: 11, itemId: "seed.summer.fast", qty: 1 });
  check("ช่องเดิมปลูกใหม่ได้เลย ไม่ต้องพรวนซ้ำ", (await go("plant", long[0]![0], long[0]![1], (now += 600), "seed.summer.fast")) === "ok");
} finally {
  await g.close();
}
process.exit(done());
