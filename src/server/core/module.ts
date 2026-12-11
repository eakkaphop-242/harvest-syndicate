import type { Router } from "express";
import type { ZodType } from "zod";
import type { RateLimit } from "./rate-limit.js";
import type { Job } from "./scheduler.js";

/** Domain ตาม docs/core/00-feature-map.md */
export type DomainId = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "I";

export interface MessageContext {
  sessionId: string;
  playerId: number | null; // ผูกกับบัญชีเมื่อมี auth
}

export interface MessageDef<T = unknown> {
  /** ชื่อ message ขึ้นต้นด้วย id ของโมดูล เช่น "farming.plant" — ต้องมีใน `ClientMessages` (src/shared/protocol.ts) */
  name: string;
  /** schema ของ `data` (ใช้ตัวเดียวกับใน `ClientMessages`) — ซอง `{reqId, data}` router ครอบให้เอง */
  schema: ZodType<T>;
  /** จำกัดถี่เฉพาะ message นี้ต่อผู้เล่น (เพิ่มจากเพดานรวม) เช่น `npc.talk` — ค่าต้องมาจากที่ทีมเคาะ */
  rateLimit?: RateLimit;
  /** โยน `GameError(code)` เพื่อปฏิเสธ · error อื่นกลายเป็น `internal_error` */
  handler: (ctx: MessageContext, payload: T) => void | Promise<void>;
}

/**
 * หนึ่ง Domain (หรือกลุ่มฟีเจอร์) = หนึ่งโมดูลใน src/server/modules/<id>/
 * โมดูลไม่ import กันตรงๆ — คุยกันผ่าน services ที่ export จาก index ของตัวเอง
 * หรือ event ภายใน; ตารางของโมดูลอยู่ที่ db/schema/<id>.ts
 */
export interface GameModule {
  id: string;
  domain: DomainId;
  routes?: (router: Router) => void;
  messages?: MessageDef<any>[];
  /** งานตามรอบ (บิล, Bin, อากาศ) — scheduler กลางเรียกให้ ชื่อขึ้นต้นด้วย id โมดูล */
  jobs?: Job[];
}
