/**
 * ลองผักเสียหลังเก็บ (#53) — `pnpm try:spoilage`
 * ส่วน 1–2 เรียกสูตรจริงใน `src/shared/spoilage.ts` · ส่วน 3–4 ขาย/ตีราคายึด/ทำปุ๋ยผ่าน server จริง (DB ในหน่วยความจำ · จำลองเวลา)
 */
import { asc, eq } from "drizzle-orm";
import { BALANCE } from "../src/shared/balance-config.js";
import { freshView, freshness, type StoreKind } from "../src/shared/spoilage.js";
import { inventoryItems } from "../src/server/db/schema/index.js";
import { withTx } from "../src/server/db/tx.js";
import { siloValue } from "../src/server/modules/market/billing.js";
import { cutShippingBin } from "../src/server/modules/market/shipping-bin.js";
import { BIN_PERIOD_MS } from "../src/server/modules/world/clock.js";
import { HOUR, checker, openTryFarm } from "./lib/try-kit.js";

const { check, done } = checker();
const FAST = "crop.spring.fast";
const NAME = { fresh: "สด", downgraded: "ลดดาวแล้ว", rotten: "เน่า" };

console.log("1) ผัก 4★ วางทิ้งไว้ (ชั่วโมงจริง)");
const HOURS = [0, 23, 24, 47, 48, 95, 96];
const at = (kind: StoreKind, h: number) => freshView({ itemId: FAST, star: 4, rotten: false, agedSeconds: 0, agedAt: new Date(0) }, kind, h * HOUR);
for (const [kind, label] of [["backpack", "กระเป๋า"], ["silo", "Silo   "], ["fridge", "ตู้เย็น  "]] as const)
  console.log(`   ${label} ${HOURS.map((h) => `${h}ชม. ${at(kind, h).rotten ? "เน่า" : `${at(kind, h).star}★`}`).join(" · ")}`);
check("กระเป๋า: 24 ชม. = 3★ · 48 ชม. = เน่า", at("backpack", 23).star === 4 && at("backpack", 24).star === 3 && at("backpack", 48).rotten);
check("Silo ช้าครึ่งหนึ่ง: 48 ชม. = 3★ · 96 ชม. = เน่า", at("silo", 47).star === 4 && at("silo", 48).star === 3 && at("silo", 96).rotten);
check("ตู้เย็น: 96 ชม. ยัง 4★", at("fridge", 96).star === 4);

console.log("\n2) ย้ายที่เก็บ");
const moved = freshness([{ kind: "backpack", fromMs: 0, toMs: 10 * HOUR }, { kind: "fridge", fromMs: 10 * HOUR, toMs: 100 * HOUR }, { kind: "backpack", fromMs: 100 * HOUR }], 113 * HOUR);
check("กระเป๋า 10 → ตู้เย็น 90 → กระเป๋า 13 = อายุ 23 ชม. ยังสด", moved.agedHours === 23 && moved.qualityDrops === 0);

const g = await openTryFarm();
try {
  const bag = () => g.db.select().from(inventoryItems).where(eq(inventoryItems.playerId, g.playerId)).orderBy(asc(inventoryItems.id));
  const put = (container: "shippingBin" | "silo" | "backpack", star: number, qty: number, agedHours: number, slot?: number) =>
    g.db.insert(inventoryItems).values({ playerId: g.playerId, container, slot, itemId: FAST, star, qty, agedSeconds: agedHours * 3600, agedAt: new Date(g.epoch), movedAt: new Date(g.epoch) });

  console.log("\n3) มูลค่าจริงบน server (ต้นหอม 4★ 10 ชิ้น)");
  const price = (star: number) => Math.floor(BALANCE.crops.slots.fast.sellPrice * BALANCE.crops.starPriceMultiplier[star - 1]! * 10);
  const cutoff = new Date(g.epoch + BIN_PERIOD_MS);
  const sell = async (aged: number) => {
    await put("shippingBin", 4, 10, aged);
    const [r] = await withTx(g.db, (tx) => cutShippingBin(tx, 1000 + aged, cutoff, { seasonAt: () => "spring" }));
    return r?.gross ?? 0;
  };
  const [s0, s30, s48] = [await sell(0), await sell(30), await sell(48)];
  console.log(`   Shipping Bin (ก่อนหักค่าสะดวก): สด ${s0} · ลดดาวแล้ว ${s30} · เน่า ${s48} (ค้างใน Bin)`);
  check("ลดดาวแล้ว = ราคา 3★ · เน่า = ขายไม่ได้", s0 === price(4) && s30 === price(3) && s48 === 0);
  await g.db.delete(inventoryItems);
  for (const h of [0, 30, 48]) await put("silo", 4, 10, h);
  const v = (await bag()).map((r) => siloValue(r, g.epoch));
  console.log(`   ตีราคายึด Silo (ก่อนหักส่วนลด 25%): ${v.map((x) => (x ? x.marketValue * x.freshnessRatio : "ไม่ยึด")).join(" · ")}`);
  check("ยึด: สดเต็มราคา · ลดดาวแล้วครึ่งราคา · เน่าไม่ยึด", v[0]!.freshnessRatio === 1 && v[1]!.freshnessRatio === 0.5 && v[2] === null);

  console.log("\n4) ผักในกระเป๋าเน่าเองตอนออฟไลน์ แล้วเอามาทำปุ๋ย");
  await g.db.delete(inventoryItems);
  await put("backpack", 4, 4, 0, 0);
  const show = async (h: number) => { const x = freshView((await bag())[0]!, "backpack", g.epoch + h * HOUR); console.log(`   ผ่านไป ${h} ชม.: ${NAME[x.stage]}${x.rotten ? "" : ` ${x.star}★`}`); };
  for (const h of [0, 30, 50]) await show(h);
  const make = (h: number) => g.farm.makeCompost(g.db, g.playerId, 2, g.epoch + h * HOUR).then(() => "ok", (e) => e.code);
  check("30 ชม. ยังทำปุ๋ยไม่ได้ · 50 ชม. ทำได้ 2 ถุง", (await make(30)) === "inventory.not_enough_rotten" && (await make(50)) === "ok" && (await bag())[0]!.itemId === "fertilizer.compost");
} finally {
  await g.close();
}
process.exit(done());
