import type { Database, Tx } from "./types.js";

/** รหัส error ของ Postgres ที่ลองใหม่ได้ทั้ง Tx */
const RETRYABLE = new Set([
  "40001", // serialization_failure
  "40P01", // deadlock_detected
]);

/** อ่านรหัส/ชื่อ constraint จาก error (drizzle ห่อ error ของ driver ไว้ใน `cause`) */
export function pgError(e: unknown): { code?: string; constraint?: string } {
  for (let cur: any = e, i = 0; cur && i < 4; cur = cur.cause, i++) {
    if (typeof cur.code === "string") return { code: cur.code, constraint: cur.constraint };
  }
  return {};
}

/**
 * รัน `fn` ใน Transaction เดียว — ทรัพย์สิน (เงิน/ของ/ที่ดิน) + แถว ledger ต้องเขียนในนี้ด้วยกัน
 * ลองใหม่อัตโนมัติเมื่อ deadlock/serialization และเมื่อชน idempotency key
 * (รอบใหม่ `changeCash` จะเห็นแถวเดิมแล้วข้าม → ไม่เบิ้ล)
 */
export async function withTx<T>(db: Database, fn: (tx: Tx) => Promise<T>, maxAttempts = 3): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await db.transaction(fn);
    } catch (e) {
      const { code, constraint } = pgError(e);
      const retry = (code && RETRYABLE.has(code)) || (code === "23505" && constraint === "ledger_idempotency_key_uq");
      if (!retry || attempt >= maxAttempts) throw e;
    }
  }
}
