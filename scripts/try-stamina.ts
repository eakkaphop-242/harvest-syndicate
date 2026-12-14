/**
 * ลอง Stamina (#75) — `pnpm try:stamina`
 * ส่วน 1 เรียกสูตรจริงใน `src/shared/stamina.ts` · ส่วน 2–3 ทำฟาร์มผ่าน server จริงจนหมดแรง แล้วดูประวัติใน DB (หน่วยความจำ)
 */
import { asc, eq } from "drizzle-orm";
import { BALANCE } from "../src/shared/balance-config.js";
import { settleStamina, spend, staminaNow, type StaminaAction } from "../src/shared/stamina.js";
import { players, staminaEvents } from "../src/server/db/schema/index.js";
import { staminaSpentSince } from "../src/server/db/stamina.js";
import { HOUR, MIN, PLOT_TILES, checker, openTryFarm } from "./lib/try-kit.js";

const { check, done } = checker();
const { max, regenPerRealHour, cost } = BALANCE.stamina;

// ---------- 1. สูตร ----------
console.log(`1) หลอดเต็ม ${max} · ฟื้น ${regenPerRealHour}/ชม.จริง · ค่าแรง: ${Object.entries(cost).map(([k, v]) => `${k} ${v}`).join(", ")}\n`);
const t0 = 0;
const empty = { value: 0, updatedAtMs: t0 };
console.log(`   เริ่มจาก 0: ${[0, 1, 2, 4, 6, 7, 24].map((h) => `${h} ชม. = ${staminaNow(empty, h * HOUR)}`).join(" · ")}`);
check("ฟื้น 4 ชม. จาก 0 = 60", staminaNow(empty, 4 * HOUR) === 60);
check("เต็มจาก 0 ใน 6 ชม. 40 นาที แล้วตันที่ 100", staminaNow(empty, 6 * HOUR + 40 * MIN) === 100 && staminaNow(empty, 6 * HOUR + 39 * MIN) < 100 && staminaNow(empty, 24 * HOUR) === 100);
check("หิวหมด = ไม่ฟื้น", staminaNow({ value: 30, updatedAtMs: t0 }, 5 * HOUR, { regenBlocked: true }) === 30);
const fed = settleStamina({ value: 30, updatedAtMs: t0 }, 5 * HOUR, { regenBlocked: true });
check("  ...กินข้าวแล้วฟื้นต่อ ไม่ได้คืนช่วงที่หิว (30 → อีก 1 ชม. = 45)", staminaNow(fed, 6 * HOUR) === 45);
check("นาฬิกาถอยหลัง ไม่ฟื้นไม่ลด", staminaNow({ value: 30, updatedAtMs: 5 * HOUR }, HOUR) === 30);
const steal = (n: number) => { let s = { value: max, updatedAtMs: t0 }, k = 0; while (k < n) { const r = spend(s, "stealCast", t0); if (!r.ok) break; s = r.next; k++; } return { k, left: s.value }; };
const st = steal(99);
check("ร่ายขโมยรวดเดียวได้ 16 ครั้ง เหลือ 4 (ครั้งละ 6)", st.k === 16 && st.left === 4);

// ---------- 2. ทำฟาร์มจนหมดแรง ----------
console.log("\n2) ทำฟาร์มผ่าน server จนหมดแรง (กดทุก 0.6 วิ)");
const g = await openTryFarm();
try {
  const start = g.epoch + HOUR;
  let now = start;
  const left = async () => {
    const [p] = await g.db.select({ v: players.stamina, at: players.staminaAt }).from(players).where(eq(players.id, g.playerId));
    return staminaNow({ value: p!.v ?? max, updatedAtMs: p!.at?.getTime() ?? now }, now);
  };
  const events = () => g.db.select().from(staminaEvents).where(eq(staminaEvents.playerId, g.playerId)).orderBy(asc(staminaEvents.id));
  const act = (a: "till" | "water", x: number, y: number) => g.act(a, x, y, (now += 600)).then(() => "ok", (e) => e.code ?? String(e));

  for (const [x, y] of PLOT_TILES) await act("till", x, y);
  console.log(`   พรวนครบ ${PLOT_TILES.length} ช่อง → เหลือ ${(await left()).toFixed(1)}`);
  for (const [x, y] of PLOT_TILES) await act("water", x, y);
  console.log(`   รดครบ ${PLOT_TILES.length} ช่อง → เหลือ ${(await left()).toFixed(1)}`);
  let more = 0, code = "ok";
  while (more < 10 && (code = await act("water", 1, 5)) === "ok") more++;
  const used = (await events()).length;
  check("พรวน 24 + รด 24 + รดเพิ่มได้อีก 2 ครั้ง แล้วหมดแรง", code === "farm.not_enough_stamina" && more === 2, `เหลือ ${(await left()).toFixed(2)} · ack ${code}`);
  check("ครั้งที่แรงไม่พอ ไม่ถูกบันทึกประวัติ", used === 50 && (await events()).length === 50, `${used} แถว`);
  now += 8 * MIN;
  check("พัก 8 นาที (ฟื้น 2) → รดได้อีก 1 ครั้ง", (await act("water", 1, 5)) === "ok" && (await act("water", 1, 5)) === "farm.not_enough_stamina");
  now += 7 * HOUR;
  check("พัก 7 ชม. → เต็มหลอด", (await left()) === 100);

  // ---------- 3. ประวัติย้อนหลัง ----------
  console.log("\n3) ประวัติย้อนหลัง 24 ชม. (เกณฑ์กันไอดีรองนับเฉพาะงานผลิต — มติ #132 ลองที่ pnpm try:theft)");
  const day = 24 * HOUR;
  const since = (at: number, actions?: StaminaAction[]) => staminaSpentSince(g.db, g.playerId, at, day, actions);
  const sum = { all: await since(now), till: await since(now, ["till"]), water: await since(now, ["water"]) };
  console.log(`   ใช้ไปทั้งหมด ${sum.all} (พรวน ${sum.till} + รด ${sum.water}) · เกณฑ์ ${BALANCE.antiAlt.minStaminaLast24h}`);
  check("รวม 102 = พรวน 48 + รด 54", sum.all === 102 && sum.till === 48 && sum.water === 54);
  check("ถึงเกณฑ์ 50 แล้ว", sum.all >= BALANCE.antiAlt.minStaminaLast24h);
  check("ครบ 24 ชม. หลังใช้ครั้งสุดท้าย → นับเป็น 0", (await since((await events()).at(-1)!.createdAt.getTime() + day)) === 0);
  await g.db.delete(players).where(eq(players.id, g.playerId));
  check("ลบตัวละคร → ประวัติหายตาม", (await events()).length === 0);
} finally {
  await g.close();
}
process.exit(done());
