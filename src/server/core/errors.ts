import type { AckCode } from "../../shared/protocol.js";

/**
 * error ที่ handler โยนเพื่อปฏิเสธคำสั่งแบบตั้งใจ — ผู้เล่นเห็นแค่ `code`
 * error ชนิดอื่นทุกตัวถือเป็น `internal_error` (ข้อความจริงอยู่ใน log server เท่านั้น)
 */
export class GameError extends Error {
  constructor(readonly code: AckCode) {
    super(code);
    this.name = "GameError";
  }
}
