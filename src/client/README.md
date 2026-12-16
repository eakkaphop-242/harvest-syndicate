# src/client/ — เกมฝั่งเบราว์เซอร์ (Phaser 3 + Preact)

ตอนนี้มี login/session flow, Character Creator และฉากต้อนรับ `LoginScene`; เมื่อเชื่อม TownRoom แล้ว `TownScene` แสดง tile layers ของแมปจริงและตำแหน่งเรือที่ sync จาก server · sprite ตัวละครและภาพเรือครบ 8 ทิศยังรอ art/งานแยก

| โฟลเดอร์ (สร้างเมื่อเริ่มใช้) | หน้าที่ |
| :--- | :--- |
| `scenes/` | Phaser Scene: `Boot` (โหลด asset), `World` (แมปกลางแจ้ง), การเปลี่ยนแมปเข้า/ออกอาคาร |
| `net/` | ตัวเชื่อม Colyseus + ส่ง `<module>.<action>` และรับ `ack` ตาม protocol ใน [`docs/tech/19`](../../docs/tech/19-tech-foundation.md) |
| `ui/` | Preact overlay (HUD, กระเป๋า, ตลาด, แชท) ฟอนต์ไทยปกติ |
| `systems/` | ระบบฝั่งจอ: กล้อง, Y-sort, แสงกลางวัน/กลางคืน, input |

**ล็อกอินและสร้างตัวละคร (#37):** ต้องล็อกอินก่อนเข้าห้อง — Google login ตั้ง cookie `hs_session` ให้ เบราว์เซอร์แนบตอนต่อ WebSocket เอง (ต้องเปิดเกมจาก origin ใน `AUTH_ALLOWED_ORIGINS`) · `GET /api/auth/me` คืนสถานะบัญชี; ถ้ายังไม่มีตัวละคร แสดง Character Creator เพื่อเลือกชื่อและ appearance ก่อน `POST /api/character` · account อยู่ใน `accounts` และผูกตัวละครได้หนึ่งตัวผ่าน `player_id`; ตัวละครอยู่ใน `players` โดย `appearance` เป็น Zod schema กลาง + JSONB/DB CHECK · `PATCH /api/character/appearance` รองรับแก้ appearance ผ่าน wardrobe API ในอนาคต · base-body WIP เป็น preview เฉพาะ dev และไม่สะท้อนตัวเลือก; production แจ้งว่า art ยังไม่พร้อม · ยังไม่มี in-game character sprite/state sync · Sarabun ถูก bundle พร้อม OFL license · โดนตัดด้วย `CloseCode.replaced` = เข้าจากที่อื่น ห้ามต่อกลับเอง

กติกา: Client ส่ง "เจตนา" ไม่ส่งผลลัพธ์ · ชนิดข้อมูลใช้ร่วมจาก `src/shared` · ห้ามคำนวณเงิน/ของเองฝั่ง Client
