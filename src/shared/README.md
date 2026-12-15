# src/shared/ — ใช้ร่วม Client และ Server

| ไฟล์/โฟลเดอร์ | หน้าที่ |
| :--- | :--- |
| `balance-config.ts` | ตัวเลขบาลานซ์จุดเดียว — **ใส่เฉพาะค่าที่ทีมเคาะแล้ว** พร้อมอ้างเอกสาร |
| `billing.ts` | กติกาบิล (#80): `billStatus` / `autoPay` / `planSeizure` — ฟังก์ชันล้วน ใช้ค่าจาก `BALANCE.absentPlayer` และ `BALANCE.seizureAndAuction` |
| `crops.ts` | roster พืชที่อนุมัติ 16 ชนิด (#54): ชื่อไทย/อังกฤษ, ฤดู, ช่อง และความสูงภาพ; ราคา/เวลาอ่านจาก `BALANCE.crops.slots` |
| `crop-growth.ts` | พืชโตแบบ lazy (#51): `plotState` โต/สุก/ดินแห้ง/รดครบ/เหี่ยว จากเวลาหว่าน + ช่วงดินชุ่ม + เวลาสิ้นฤดู · `mergeWetIntervals` · `growNeedMs` — ฟังก์ชันล้วน ตัวเลขมาจาก `BALANCE.crops` |
| `crop-harvest.ts` | เก็บเกี่ยว (#52): `rollHarvest` จำนวนผล + ดาวทีละผล (ปุ๋ย + ทักษะปลูก 2★/5★) · `starChances` ตารางโอกาสดาวของต้น · `sellPrice(slot, star, season)` ราคาขายต่อผล — ฟังก์ชันล้วน `rng` ฉีดเข้ามา ตัวเลขมาจาก `BALANCE.crops` |
| `inventory.ts` | กระเป๋า + กอง (#77): `addToBackpack` รวมกอง/เปิดช่อง/ล้น · `backpackSlots` · `upgradePrice` · `storeCapacity` (Silo/Barn นับเป็นชิ้น) · `canStack` — ฟังก์ชันล้วน ตัวเลขมาจาก `BALANCE.storage` |
| `protocol.ts` | สัญญา client↔server: ชื่อ message + Zod (`ClientMessages`), ซอง `{reqId, data}`, `Ack`/`AckCode`, ตัวช่วย `uint`/`posInt` |
| `stamina.ts` | Stamina แบบ lazy (#75): `staminaNow` / `spend` / `settleStamina` + นับประวัติการใช้ย้อนหลัง `staminaSpentInWindow` (ฟังก์ชันล้วน ตัวเลขมาจาก `BALANCE.stamina`) |
| `state.ts` | Colyseus state class (`TownState`, `PlayerState`) ใช้ร่วมให้ client ได้ type |
| `market.ts` | สูตรตลาด NPC (#82): `marketMultiplier` / `sellQuote` แบบ integral และ `recover` ค่า S เป็นขั้นตามวันเกม — ตัวเลขอ่านจาก `BALANCE.market` |
| `formulas/` (สร้างเมื่อเริ่มใช้) | สูตรต่อ Domain เป็นฟังก์ชันล้วน เช่น ความสดของสินค้า, เพดานขโมย (`Q2`) |
