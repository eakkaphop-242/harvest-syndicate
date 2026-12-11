import { z } from "zod";

try { process.loadEnvFile(); } catch { /* ไม่มี .env — ใช้ค่า default */ }

export const config = z.object({
  PORT: z.coerce.number().default(2567),
  DATABASE_URL: z.string().default("postgres://harvest:harvest@localhost:5432/harvest"),
  /** ใช้ครั้งเดียวตอนสร้างโลกใหม่ (DB ว่าง) — ปกติไม่ต้องตั้ง: ใช้เวลาตัดรอบ 04:00 ล่าสุด · หลังจากนั้นอ่านจาก world_meta */
  WORLD_EPOCH: z.string().datetime({ offset: true }).optional(),
  SCHEDULER_TICK_SECONDS: z.coerce.number().int().min(1).default(30),
  // ขีดจำกัดทางเทคนิค (กัน spam/payload ยักษ์ — ไม่ใช่ค่าบาลานซ์เกม) [จูน] ตามที่วัดจริง
  WS_MAX_PAYLOAD_BYTES: z.coerce.number().int().min(256).default(4096),
  CMD_RATE_PER_SEC: z.coerce.number().positive().default(20),
  CMD_BURST: z.coerce.number().int().min(1).default(40),
  CMD_QUEUE_MAX: z.coerce.number().int().min(1).default(16),
}).parse(process.env);
