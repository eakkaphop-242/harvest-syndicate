# 26 — รีวิวสถาปัตยกรรม 2026-12 (Architecture Review)

> **รีวิวโดย AI (agent ระดับ senior, อ่านอย่างเดียว) 2026-12-10 — ไม่ใช่มติ** · มติที่เจ้าของงานเคาะจากรีวิวนี้อยู่ที่ [`19`](19-tech-foundation.md) ข้อ 0
> บริบท: ผู้เล่นจริงเริ่ม 3–4 คน เพดานไม่ถึง 50 คน (เอกสารเดิมเผื่อ 300+)

## สรุป
โค้ดตอนนี้เป็นโครงตั้งต้น (scaffold) — ทิศทางหลักถูกแล้ว (process เดียว, Postgres ก้อนเดียว, ไม่มี Redis, lazy evaluation) แต่ยังขาดของพื้นฐานที่ Demo ต้องใช้จริง: auth, การเดินที่ server ตัดสิน, scheduler, ตาราง, เทสต์/CI, deploy/backup และเอกสารหลายจุดออกแบบเผื่อ 300+ คนเกินจำเป็น

## 1. โค้ดจริง vs เอกสาร (ณ วันที่รีวิว)
- มีจริง: Express + Colyseus 0.18 ตัวเดียว, `TownRoom` ห้องเดียวเก็บแค่ x,y, router รวม message ทุกโมดูล (Zod + ack), โมดูล `world` มีแค่ `worldDay()`, ตาราง `players` / `economy_ledger` / `telemetry_events`, client หน้าเปล่า
- เอกสารไม่ตรงโค้ด: docs/19 บอก "ทดสอบแล้ว" แต่ไม่มีเทสต์/Vitest · path `TownRoom.ts` ผิด · `JobDef` ยังไม่มี · ไม่มี GitHub Actions *(แก้ใน PR เดียวกับเอกสารนี้แล้ว)*
- บั๊ก/ช่องโหว่ในโค้ด:
  - เดินเชื่อตำแหน่งจาก client (`TownRoom.ts`) → วาร์ปได้
  - `playerId: null` ทุก handler → ยังไม่มี auth
  - handler async ไม่เรียงคิวต่อผู้เล่น → คำสั่งเงิน/ของซ้อนกันอาจเบิ้ล
  - ส่ง `e.message` ดิบกลับ client · ack ไม่มี request id
  - `onLeave` ลบผู้เล่นทันที ไม่ใช้ `allowReconnection`
  - คอลัมน์ `timestamp` ไม่มี timezone
  - `WORLD_EPOCH` อยู่ใน env → เปลี่ยนค่าแล้วเวลาโลกกระโดด
  - `docker-compose.yml` เปิด port 5432 ออกนอก + รหัสผ่าน `harvest` (อันตรายถ้าใช้บน server จริง)
  - prod ต้องพึ่ง `drizzle-kit` (devDependency) รัน migration

## 2. เหมาะกับ ≤ 50 คนไหม
- **ทำให้ง่ายลง:** ห้องเดียวทั้งเมือง+ฟาร์ม (ในอาคารเป็นฟิลด์ `zone`) · ไม่ต้องทำ AOI/state filtering/load test · ตลาดใช้แถว DB ล็อกใน Tx ไม่ต้องมี RAM cache · ไม่ต้องมี queue/cron library ใช้ unique constraint ต่องานแทน
- **เลื่อนไปหลัง MVP:** Elastic Districts/Archive, EMA Population Scaling + กัน Sybil 10–600 ไอดี, เกณฑ์ `antiAlt`, Weekly Meta เต็ม (ใช้ SQL view พอ)
- **ขาดจริง:** auth, เดินแบบ server ตัดสิน + collision จาก `.tmj`, แคตตาล็อกไอเทม/พืช (id), คิวคำสั่งต่อผู้เล่น, scheduler, migration ตอนบูต, graceful shutdown, reconnection

## 3. Data model ที่เสนอ
- **Demo:** `players` (+auth, `last_seen_at`, ตำแหน่ง/zone) · `world_meta` (epoch, `world_seed`, `cycle_no`) · `weather_days(day PK, kind)` · `farm_tiles(owner, tx, ty, crop_id, planted_day, growth_days, last_watered_day, last_eval_day, quality)` · `inventory_items(player, container, item_id, qty, quality, produced_at)` · `market_items(item_id, supply_s, updated_at)` · `economy_ledger` (+`ref_type/ref_id`, `idempotency_key UNIQUE`) · `theft_events` + `shield_until` · `job_runs(job, period_key) UNIQUE`
- **MVP:** การ์ดเควส/NPC เป็นข้อมูลคงที่ใน `src/shared` · `player_quests` · `npc_affinity` · `npc_cooldowns` · `animals` (หมาเฝ้าแปลงเป็น kind หนึ่ง)
- **บันทึก:** ทรัพย์สินเขียน Postgres ทุก action ใน Tx เดียวกับ ledger · Colyseus state = ภาพสะท้อน · crash เสียแค่ตำแหน่ง/การร่ายค้าง
- **งาน 24 ชม.:** loop คำนวณ `period_key` → งวดที่ยังไม่มีใน `job_runs` ไล่ทำทีละงวดใน Tx เดียวกับ INSERT `job_runs` + ledger (คีย์ `job:period:player`)
- **รีเซ็ต 36 วัน:** job คีย์ `cycle_no`: `pg_dump` → `cycle_results` → แปลงตามตาราง carry-over ใน Tx เดียว

## 4. เวลา
Lazy evaluation + บันทึกอากาศรายวัน (`weather_days`, สุ่มด้วย seed แล้ว `ON CONFLICT DO NOTHING`) · ราคาตลาดฟื้นด้วยสูตรปิด (`docs/17` §C) คำนวณตอนอ่าน · tick 20 Hz เฉพาะเดิน/ร่าย · เวลาที่ต้องเดินจริงมีแค่ job บิล/Bin/รีเซ็ต/backup

## 5. สัญญา client–server
`src/shared/protocol.ts` รวม message `<module>.<action>` + Zod · ack มี `reqId` + `code` enum · ย้าย class state ไป shared · ตัวเลข int/ไม่ติดลบ/มีขอบเขต · client ส่งแค่เจตนา · ปิดช่องโกง: วาร์ป, spam (rate limit + ขนาด payload), หลายแท็บ (เตะ session เก่า), race (คิวต่อผู้เล่น)

## 6. เทสต์ / CI / deploy
Vitest กับ service ล้วนที่รับ `now` เป็นพารามิเตอร์ + เทสต์ "รัน job สองครั้งผลเท่าเดิม" · CI: typecheck, vitest, `verify-docs`, `drizzle-kit check` · migration ตอนบูตด้วย migrator ของ drizzle-orm · restart อัตโนมัติ + HTTPS · Postgres bind localhost · `pg_dump` ทุกคืนออกนอกเครื่อง + ซ้อม restore · log JSON + `/health` + uptime ping

## 7. ความเสี่ยง
- **สูง:** ไม่มี auth + ไม่เรียงคิวคำสั่ง · เดินเชื่อ client · อากาศไม่ถูกบันทึก (lazy เพี้ยน) · ไม่มี backup · นิยามรีเซ็ตขัดกันเอง (`14` vs `Q13` vs Audit M1)
- **กลาง:** epoch ใน env, `timestamp` ไม่มี tz, ack ไม่มี reqId, ไม่มี reconnection, ไม่มี CI/เทสต์, drizzle-kit ใน prod
- **ต่ำ:** error text รั่ว, `express.static` ขึ้นกับ cwd, dependency client ลงใน prod
