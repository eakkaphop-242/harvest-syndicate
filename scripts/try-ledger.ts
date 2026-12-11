/**
 * ลอง ledger (#41) บนเครื่อง
 *   - มี Docker: `pnpm db:up && pnpm db:migrate` แล้ว `pnpm try:ledger` → ใช้ Postgres จริง (DATABASE_URL)
 *   - ไม่มี Docker: `pnpm try:ledger` เฉยๆ → ใช้ Postgres ในหน่วยความจำ (PGlite) อัตโนมัติ
 * สร้างผู้เล่นทดสอบชั่วคราว แล้วลบทิ้งตอนจบ
 */
import { eq } from "drizzle-orm";
import { GameError } from "../src/server/core/errors.js";
import { auditCash, changeCash } from "../src/server/db/ledger.js";
import { createMemoryDb } from "../src/server/db/memory-db.js";
import { economyLedger, inventoryItems, players } from "../src/server/db/schema/index.js";
import { withTx } from "../src/server/db/tx.js";
import type { Database } from "../src/server/db/types.js";

let db: Database;
let close: () => Promise<void>;
let where: string;
try {
  const real = await import("../src/server/db/index.js");
  await real.db.execute("select 1 from economy_ledger where idempotency_key is null limit 1" as never);
  db = real.db as unknown as Database;
  close = () => real.pool.end();
  where = "Postgres จริง (DATABASE_URL)";
} catch {
  ({ db, close } = await createMemoryDb());
  where = "Postgres ในหน่วยความจำ (PGlite) — ต่อ DB จริงไม่ได้ หรือยังไม่ได้ pnpm db:migrate";
}
console.log(`ใช้: ${where}\n`);

let pass = 0, fail = 0;
const check = (label: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  ok ? pass++ : fail++;
  console.log(`${ok ? "✅" : "❌"} ${label.padEnd(48)} ได้ ${JSON.stringify(got)}${ok ? "" : `  (ควรได้ ${JSON.stringify(want)})`}`);
};

const name = `try_${Date.now()}`;
const [{ id }] = await db.insert(players).values({ name }).returning({ id: players.id });
const cash = async () => (await db.select({ c: players.cash }).from(players).where(eq(players.id, id)))[0]!.c;

try {
  await withTx(db, (tx) => changeCash(tx, { playerId: id, delta: 1000, reason: "dev.grant" }));
  check("ให้เงิน 1000", await cash(), 1000);

  const bill = { playerId: id, delta: -300, reason: "billing.autopay", refType: "bill", refId: "day-1", idempotencyKey: `billing:day-1:${id}` };
  const runs = await Promise.all([1, 2, 3].map(() => withTx(db, (tx) => changeCash(tx, bill))));
  check("ตัดบิล 300 พร้อมกัน 3 รอบ (คีย์เดียวกัน) → หักครั้งเดียว", runs.map((r) => r.applied).sort(), [false, false, true]);
  check("ยอดหลังตัดบิล", await cash(), 700);

  const err = await withTx(db, async (tx) => {
    await tx.insert(inventoryItems).values({ playerId: id, container: "backpack", slot: 0, itemId: "seed.melon", qty: 1 });
    await changeCash(tx, { playerId: id, delta: -5000, reason: "market.buy" });
  }).catch((e) => e);
  check("ซื้อของ 5000 ทั้งที่มี 700 → ปฏิเสธ", err instanceof GameError ? err.code : String(err), "ledger.insufficient_funds");
  check("…และของที่ใส่ไปใน Tx เดียวกันไม่ถูกบันทึก", (await db.select().from(inventoryItems).where(eq(inventoryItems.playerId, id))).length, 0);
  check("…เงินยังเท่าเดิม", await cash(), 700);

  const neg = await db.update(players).set({ cash: -1 }).where(eq(players.id, id)).then(() => "ผ่าน", () => "DB ปฏิเสธ");
  check("แก้เงินให้ติดลบตรงๆ", neg, "DB ปฏิเสธ");
  check("ตรวจบัญชี: ยอดเงิน = ผลรวม ledger", (await auditCash(db)).filter((r) => r.playerId === id), []);

  console.log("\nสมุดบัญชีของผู้เล่นทดสอบ:");
  console.table(
    (await db.select().from(economyLedger).where(eq(economyLedger.playerId, id)).orderBy(economyLedger.id)).map((r) => ({
      delta: r.delta, ยอดหลัง: r.balanceAfter, เหตุผล: r.reason, ref: r.refType ? `${r.refType}:${r.refId}` : "", กันซ้ำ: r.idempotencyKey ?? "",
    })),
  );
} finally {
  await db.delete(players).where(eq(players.id, id)); // ลบผู้เล่นทดสอบ (ledger/ของลบตาม)
  await close();
}
console.log(`สรุป: ผ่าน ${pass} ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
