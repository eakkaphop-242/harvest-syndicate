/**
 * ลองกระดานหน้าซอย — `pnpm try:board` (DB ในหน่วยความจำ · ไม่ต้องเปิด server)
 * คนย้ายเข้า → ออฟไลน์ → ลบตัวละคร → เล่นใหม่ ดูว่ากระดานขึ้นอะไร
 */
import { eq } from "drizzle-orm";
import { boardRows } from "../src/shared/plot-board.js";
import { createMemoryDb } from "../src/server/db/memory-db.js";
import { players } from "../src/server/db/schema/index.js";
import { readPlotOwners } from "../src/server/modules/farm/plot-board.js";
import { createFarm } from "../src/server/modules/farm/service.js";
import { standInFarmRules } from "../src/server/modules/farm/stand-in-rules.js";
import { loadMaps } from "../src/server/modules/movement/maps.js";

const { db, close } = await createMemoryDb();
const maps = loadMaps(undefined, { includeDev: true });
const farm = createFarm({ maps, rules: standInFarmRules(), world: { epoch: 0, worldSeed: 1 } });
const ZONE = "farm-lane-1";
let fail = 0;
const read = async () => boardRows(await readPlotOwners(db, maps), ZONE, "ต้น");
const show = async (title: string) => {
  const rows = await read();
  console.log(`\n${title}`);
  for (let i = 0; i < rows.length; i += 4) console.log("   " + rows.slice(i, i + 4).map((r) => `${r.plot.padStart(2)} ${r.owner ?? "ว่าง"}${r.mine ? " (บ้านคุณ)" : ""}`.padEnd(20)).join(""));
  return rows;
};
const check = (label: string, ok: boolean) => { if (!ok) fail++; console.log(`${ok ? "✅" : "❌"} ${label}`); };
const move = async (name: string) => { const [p] = await db.insert(players).values({ name }).returning(); return farm.assignPlot(db, p!.id, ZONE); };

for (const n of ["มะลิ", "ต้น", "ฟ้าใส"]) await move(n);
const a = await show("เริ่ม 3 คน (ต้นเป็นคนอ่าน)");
await db.update(players).set({ lastSeenAt: new Date(Date.now() - 5 * 86_400_000) }).where(eq(players.name, "มะลิ"));
check("มะลิหายไป 5 วัน → กระดานเหมือนเดิมทุกอย่าง", JSON.stringify(await read()) === JSON.stringify(a));
await db.delete(players).where(eq(players.name, "มะลิ"));
check("มะลิลบตัวละคร → แปลง 1 ว่างทันที", (await show("มะลิลบตัวละคร"))[0]!.owner === null);
const plot = await move("กล้า");
const c = await show("มะลิเล่นใหม่ในชื่อ กล้า");
check(`กล้าได้แปลง ${plot} (เลขน้อยสุดที่ว่าง)`, c[0]!.owner === "กล้า");
check("ไม่มีชื่อเก่าหรือร่องรอยว่าเป็นคนเดียวกัน", !JSON.stringify(c).includes("มะลิ"));
await close();
console.log(fail ? `\n${fail} ข้อไม่ผ่าน` : "\nผ่านทั้งหมด");
process.exit(fail ? 1 : 0);
