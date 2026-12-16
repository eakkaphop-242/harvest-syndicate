import { Schema, MapSchema, type } from "@colyseus/schema";

/**
 * State ที่ server sync ให้ client (20 Hz) — อยู่ใน shared เพื่อให้ client ได้ type เดียวกัน
 * กติกา: ใส่เฉพาะสิ่งที่ทุกคนในห้องเห็นได้ · ข้อมูลส่วนตัว (เงิน/กระเป๋า) ส่งผ่าน message แยก
 */
export class PlayerState extends Schema {
  /** ชื่อตัวละครที่แสดงบนหัวในโลกเกม */
  @type("string") name = "";
  /** รูปลักษณ์ตัวละคร (JSON ของ CharacterAppearance) — ทุกคนในห้องเห็นได้ */
  @type("string") appearance = "";
  /** แมป/โซนที่อยู่ (ห้องเดียวทั้งเมือง+ฟาร์ม · ในอาคาร = แมปแยก) — ตรงกับชื่อไฟล์ public/game/maps/<zone>.tmj */
  @type("string") zone = "";
  /** ตำแหน่งกึ่งกลางเท้า (พิกเซล) — server เป็นผู้ตัดสิน client ห้ามส่งมา */
  @type("number") x = 0;
  @type("number") y = 0;
  /** ชั้นที่อยู่: 0 = พื้นล่าง/ใต้สะพาน · 1 = ลานบน/บนสะพาน — client ใช้เลือกว่าวาดตัวใต้หรือทับสะพาน */
  @type("uint8") level: 0 | 1 = 0;
  /** ทิศที่หัน (ไว้เล่นอนิเมชัน) */
  @type("string") facing: "up" | "down" | "left" | "right" = "down";
  @type("boolean") moving = false;
  /** กำลังวิ่งเร็ว (กด Shift + มี Stamina พอ) */
  @type("boolean") sprinting = false;
  /** หลุดการเชื่อมต่อ รอกลับมา (allowReconnection) */
  @type("boolean") away = false;
  /** อยู่บนเรือพาย ชั่วคราว (#212) */
  @type("boolean") boating = false;
  /** ผู้เล่นอยู่บนจุดขึ้นลงเรือ/ฝั่งที่กำหนด (#212) */
  @type("boolean") atDock = false;
  /** โซนตกปลาใต้ตัว: nearshore/offshore/reef/"" (#212) */
  @type("string") fishingZone = "";
}

/** เรือพายชั่วคราว — หนึ่งเรือต่อผู้เล่น บังคับโดย server (#212) */
export type BoatFacing = "up" | "up-right" | "right" | "down-right" | "down" | "down-left" | "left" | "up-left";
export class BoatState extends Schema {
  @type("string") zone = "";
  @type("number") x = 0;
  @type("number") y = 0;
  @type("uint8") level: 0 | 1 = 0;
  @type("string") facing: BoatFacing = "down";
  @type("boolean") moving = false;
  @type("string") pilotSessionId = "";
}

/** ของที่ตกบนพื้น (#83 ส่วน 2) — ทุกคนเห็น · ไม่บอกว่าใครทำหล่น */
export class GroundItemState extends Schema {
  @type("string") zone = "";
  /** ช่องในแมป */
  @type("number") tx = 0;
  @type("number") ty = 0;
  @type("string") itemId = "";
  @type("number") qty = 0;
  /** 0 = ไม่มีดาว */
  @type("number") star = 0;
  /** เน่าแล้ว (#53) */
  @type("boolean") rotten = false;
  /** เก็บได้เฉพาะเจ้าของฟาร์มถึงเวลานี้ (ms · 0 = ใครก็เก็บได้) */
  @type("number") reservedUntil = 0;
  /** ชั้นที่ของวางอยู่ (เหมือน PlayerState.level) */
  @type("uint8") level = 0;
}

export class TownState extends Schema {
  @type({ map: PlayerState }) players = new MapSchema<PlayerState>();
  /** key = sessionId ของผู้เล่นบังคับเรือ */
  @type({ map: BoatState }) boats = new MapSchema<BoatState>();
  /** key = id ของแถว ground_items */
  @type({ map: GroundItemState }) ground = new MapSchema<GroundItemState>();
  /**
   * กระดานย่าน + ป้ายหน้าบ้าน: `zone:plot` → ชื่อเจ้าของ ("" = ว่าง) · อ่านเป็นแถวด้วย `boardRows()` (shared/plot-board.ts)
   * มีแค่ชื่อ — ห้ามเพิ่มสถานะออนไลน์/เวลาเข้าล่าสุด/id ผู้เล่น (มติ 2026-12-14)
   */
  @type({ map: "string" }) plots = new MapSchema<string>();
}
