import { z } from "zod";

/**
 * สัญญา Client ↔ Server จุดเดียว (มติ docs/tech/19 ข้อ 0.7 · issue #39)
 *
 * - Client ส่ง message ชื่อ `<module>.<action>` + ซองข้อมูล `{ reqId, data }`
 * - Server ตอบ `ack` ทุกคำสั่ง: `{ reqId, name, ok, code? }` — `code` เป็น enum เท่านั้น
 *   ไม่ส่งข้อความ error ดิบ (FE แปล code เป็นข้อความเอง)
 * - Client ส่งแค่ "เจตนา" — server ตรวจระยะ/Stamina/cooldown เอง
 * - เพิ่ม message ใหม่: เพิ่มใน `ClientMessages` ด้านล่าง แล้วให้โมดูลฝั่ง server ใช้ schema จากที่นี่
 */

// ---------- ตัวช่วย Zod สำหรับตัวเลข (int, ไม่ติดลบ, มีขอบเขตเสมอ) ----------

/** จำนวนเต็มไม่ติดลบ ต้องระบุเพดานทุกครั้ง (กันส่งค่ามหาศาล/ทศนิยม/NaN) */
export const uint = (max: number) => z.number().int().min(0).max(max);
/** จำนวนเต็มตั้งแต่ 1 ขึ้นไป (เช่น จำนวนชิ้น) */
export const posInt = (max: number) => z.number().int().min(1).max(max);

/** reqId ที่ client ตั้งเอง ใช้จับคู่ ack — วนกลับได้ ไม่ต้องไม่ซ้ำตลอดไป */
export const ReqId = uint(0xffff_ffff);

/** ซองข้อมูลทุก message จาก client */
export const envelope = <T extends z.ZodType>(data: T) => z.object({ reqId: ReqId, data }).strict();

// ---------- รหัสผลลัพธ์ ----------

/**
 * รหัสใน ack — โมดูลเพิ่มรหัสของตัวเองที่นี่ (ขึ้นต้นด้วย id โมดูล เช่น "farming.not_tilled")
 * ห้ามใส่ข้อความ/ตัวเลขลงในรหัส
 */
export const AckCode = z.enum([
  "invalid_payload", //   รูปแบบผิด (Zod ไม่ผ่าน / ไม่มีซอง)
  "unknown_message", //   ชื่อ message ไม่มีในระบบ
  "rate_limited", //      ส่งถี่เกิน (ไม่ประมวลผล)
  "busy", //              คิวคำสั่งของผู้เล่นคนนี้เต็ม
  "not_allowed", //       ทำไม่ได้ในสถานะนี้ (ใช้ทั่วไป)
  "internal_error", //    server พัง — รายละเอียดอยู่ใน log ฝั่ง server เท่านั้น
  "ledger.insufficient_funds", // เงินไม่พอ (db/ledger.ts)
]);
export type AckCode = z.infer<typeof AckCode>;

/** คำตอบมาตรฐานทุกคำสั่ง · `reqId` เป็น null เมื่ออ่าน reqId จากซองไม่ได้ */
export const Ack = z.object({
  reqId: ReqId.nullable(),
  name: z.string(),
  ok: z.boolean(),
  code: AckCode.optional(),
});
export type Ack = z.infer<typeof Ack>;

/** ชื่อ message ฝั่ง server → client */
export const ServerMessages = { ack: "ack" } as const;

// ---------- message จาก client (รวมทุกโมดูลไว้ที่นี่) ----------

/**
 * ทะเบียน message จาก client: ชื่อ → schema ของ `data`
 * ตอนนี้มีแค่ `dev.*` (ไว้ลองบนเครื่อง) — โมดูลจริงตัวแรก (movement/farming) เพิ่มที่นี่
 * ตัวอย่าง: `"farming.till": z.object({ tx: uint(MAP_MAX), ty: uint(MAP_MAX) })`
 */
export const ClientMessages = {
  // --- dev เท่านั้น (ปิดเมื่อ NODE_ENV=production) — ใช้ลอง protocol บนเครื่อง: `pnpm try:protocol` ---
  "dev.echo": z.object({ n: uint(1000) }).strict(),
  "dev.fail": z.object({}).strict(),
  "dev.spend": z.object({ amount: posInt(1000) }).strict(),
} satisfies Record<string, z.ZodType>;
export type ClientMessageName = keyof typeof ClientMessages;

/** ชื่อ message ต้องเป็น `<module>.<action>` ตัวพิมพ์เล็ก */
export const MESSAGE_NAME = /^[a-z][a-z0-9]*\.[a-z][a-zA-Z0-9]*$/;

// ---------- ของเก่า (รอ issue เดินแบบ server ตัดสิน) ----------

/** @deprecated ตำแหน่งจาก client — จะเปลี่ยนเป็นทิศทาง (`movement.*`) ตาม docs/tech/19 หัวข้อ 5 ข้อ 1 */
export const LegacyMoveInput = z.object({ x: z.number().finite(), y: z.number().finite() });
export type LegacyMoveInput = z.infer<typeof LegacyMoveInput>;
