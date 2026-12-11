# src/shared/ — ใช้ร่วม Client และ Server

| ไฟล์/โฟลเดอร์ | หน้าที่ |
| :--- | :--- |
| `balance-config.ts` | ตัวเลขบาลานซ์จุดเดียว — **ใส่เฉพาะค่าที่ทีมเคาะแล้ว** พร้อมอ้างเอกสาร |
| `protocol.ts` | สัญญา client↔server: ชื่อ message + Zod (`ClientMessages`), ซอง `{reqId, data}`, `Ack`/`AckCode`, ตัวช่วย `uint`/`posInt` |
| `state.ts` | Colyseus state class (`TownState`, `PlayerState`) ใช้ร่วมให้ client ได้ type |
| `formulas/` (สร้างเมื่อเริ่มใช้) | สูตรต่อ Domain เป็นฟังก์ชันล้วน เช่น ตลาด (`docs/game-design/17`), ความสดของสินค้า, เพดานขโมย (`Q2`) |
