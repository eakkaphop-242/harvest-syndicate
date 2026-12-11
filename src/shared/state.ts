import { Schema, MapSchema, type } from "@colyseus/schema";

/**
 * State ที่ server sync ให้ client (20 Hz) — อยู่ใน shared เพื่อให้ client ได้ type เดียวกัน
 * กติกา: ใส่เฉพาะสิ่งที่ทุกคนในห้องเห็นได้ · ข้อมูลส่วนตัว (เงิน/กระเป๋า) ส่งผ่าน message แยก
 */
export class PlayerState extends Schema {
  @type("number") x = 0;
  @type("number") y = 0;
}

export class TownState extends Schema {
  @type({ map: PlayerState }) players = new MapSchema<PlayerState>();
}
