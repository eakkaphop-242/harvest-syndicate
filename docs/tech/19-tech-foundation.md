# 19 — Tech Foundation (โครงสร้างระบบที่ไม่ผูกกับกติกาเกม)

เอกสารนี้วาง **โครงสร้างเทคนิคกลาง** ให้แต่ละ Domain (`A–I`) เสียบเข้ามาเป็นโมดูลได้ทีละตัว **โดยไม่ต้องรอทีมเคาะฟีเจอร์ครบ** และไม่เดาตัวเลข/กติกาเกมที่ยังไม่เคาะ
สแตกตาม [`12-tech-stack-and-art-pipeline.md`](12-tech-stack-and-art-pipeline.md): Node/TS โปรเจกต์เดียว + Colyseus ฝัง + PostgreSQL ก้อนเดียว (ไม่มี Redis)
โค้ดโครงนี้มีอยู่แล้วใน `src/` (**ยังไม่มีชุดเทสต์และ CI** — อยู่ในงานค้างข้อ 5) — ส่วนกติกาเกมให้ดูภาคผนวก (ร่าง ไม่ผูกมัด)

---

## 0. มติโครงสร้าง (เจ้าของงาน 2026-12-10 — รอทีมยืนยัน)

ต่อจากรีวิวสถาปัตยกรรม [`26-architecture-review-2026-12.md`](26-architecture-review-2026-12.md) *(รีวิวโดย AI ไม่ใช่มติ)*

| # | เรื่อง | มติ |
| :---: | :--- | :--- |
| 1 | ขนาดที่ออกแบบรองรับ | **เริ่ม 3–4 คน เพดานไม่ถึง 50 คน** เล่นกันใน office → **ทำแบบง่าย:** Node process เดียว, Colyseus **ห้องเดียว** (เมือง + ทุกฟาร์ม · ในอาคารเป็นฟิลด์ `zone`), Postgres ก้อนเดียว, ไม่มี Redis/queue/shard · ระบบที่ออกแบบไว้สำหรับ 300+ (Elastic Districts/Archive, EMA/Sybil 10–600 ไอดี, RAM cache ตลาด, Weekly Meta เต็ม) **เลื่อนไปหลัง MVP** — มติเดิมยังอยู่ในเอกสาร ไม่ได้ลบ |
| 2 | เวลาโลก | **Lazy evaluation** (ไม่ tick ทั้งโลก): ผักโต/ความสด/ราคาตลาดฟื้น คำนวณตอนอ่าน · **อากาศรายวันบันทึกลง DB** ตอนคำนวณครั้งแรก (lazy ต้องอิงข้อมูลที่ไม่เปลี่ยน) · tick 20 Hz ใช้เฉพาะการเดิน/ร่ายขโมย/หวดไล่ · epoch ของโลกเก็บใน DB ไม่ใช่ env · **epoch ปัดให้ตรง `04:00` เวลาไทยตรง `BALANCE.worldCutoff`** · ปี 1 เดือน 1 = ใบไม้ผลิ · ปีนับต่อเนื่องหลังรีเซ็ต · เลขรอบ = `floor((year−1)/3)+1` คำนวณด้วยฟังก์ชันแยก (มติ 2026-12-11 — [`14`](../core/14-time-and-core-decisions.md) ข้อ 1.1) |
| 3 | งานตามรอบ | **ตัดรอบพร้อมกันทั้งเซิร์ฟ** (บิล 24 ชม. + Shipping Bin) — เวลาตัดรอบ **`04:00` เวลาไทย** (มติ 2026-12-11 แบบ Genshin รีเซ็ต 04:00 — Bin ตัด 04/10/16/22 · `BALANCE.worldCutoff`) · scheduler เดียว + ตาราง `job_runs(job, period_key) UNIQUE` ไล่งวดที่ตกหล่นหลัง restart · ledger มี `idempotency_key UNIQUE` → รันซ้ำไม่เบิ้ล |
| 4 | ล็อกอิน | **Google Login** · **1 บัญชี Google = 1 ตัวละคร** · เปิดหลายแท็บ/เครื่อง → เตะ session เก่า |
| 5 | ลบตัวละคร | สร้างใหม่ได้ (เผื่ออยากเริ่มใหม่) · ลบแล้ว **ล้างหมด** (เงิน/ของ/ฟาร์ม/ความสนิท — เหลือแค่ชื่อใน Hall of Fame) · **ลบไม่ได้ถ้ายังมีหนี้/ติดคุก** · ลบซ้ำต้องรอ `[จูน]` → กันกู้แล้วลบหนีหนี้/ส่งของให้ตัวใหม่ |
| 6 | เควส NPC (`F10`) | แบบ **มีโอกาส** ไม่มีรอบรีเฟรช — ทอยตอนคุย NPC แล้วบันทึกผลลง DB ทันที (รีโรลไม่ได้) · NPC พักหลังจบเควส · ถือได้จำกัด · **กันกดคุยรัว:** ผลทอยล็อกต่อ NPC ต่อช่วง (กดซ้ำได้ผลเดิม) + rate limit คำสั่งคุยที่ server — ดู [`25`](../game-design/25-npc-daily-requests-and-dialogue.md) |
| 7 | สัญญา client–server | Client ส่งแค่ **เจตนา** (ทิศเดิน, tile ที่จะใช้เครื่องมือ, เริ่ม/ยกเลิกขโมย) · server ตรวจระยะ/Stamina/cooldown เอง · **เรียงคำสั่งต่อผู้เล่นทีละคำสั่ง** (กันเงิน/ของเบิ้ล) · ack มี `reqId` + `code` (enum) ไม่ส่งข้อความ error ดิบ · message ทั้งหมดรวมใน `src/shared/protocol.ts` |
| 8 | ข้อมูล & สำรอง | ทรัพย์สินเขียน Postgres ทุก action ใน Tx เดียวกับ ledger · Colyseus state เป็นแค่ภาพสะท้อน (ตำแหน่งบันทึกตอนออก/เป็นช่วง) · คอลัมน์เวลาใช้ `timestamptz` · migration รันตอนบูต · `pg_dump` ทุกคืน + ก่อน migration/รีเซ็ต และต้องซ้อม restore |
| 9 | ที่รัน server | **เครื่องใน office + Tailscale Funnel** (ฟรี, https `ts.net` ใช้กับ Google Login ได้, ไม่ต้องเปิด 24/7) — รายละเอียด/ทางสำรองใน [`12`](12-tech-stack-and-art-pipeline.md) ข้อ 4 · ต้องผ่าน spike ทดสอบก่อน |
| — | ยังไม่เคาะ | ตารางรีเซ็ต 36 วัน (หาย/ติดตัว/แปลงแต้ม — Design Review #1 หลัง MVP, ออกแบบตารางให้รองรับไว้) |

**งานที่ต้องทำก่อนเริ่มโค้ด Demo** เปิดเป็น issue บน board แล้ว (label `architecture`)

---

## 1. หลักการ (ไม่เปลี่ยนตามฟีเจอร์)

1. **Server เป็นผู้ตัดสิน:** Client ส่ง "เจตนา" ห้ามส่งผลลัพธ์ (ตำแหน่ง/เงิน/ของ)
2. **ทรัพย์สินอยู่ใน Postgres เสมอ** เขียนในทรานแซกชันเดียว; RAM ใช้เก็บของชั่วคราว/แคชที่สร้างใหม่ได้
3. **Lazy evaluation:** สิ่งที่เปลี่ยนตามเวลา (โต, เน่า, เกราะ, Stamina) คำนวณจาก timestamp ตอนอ่าน ไม่ tick ทั้งโลก
4. **สูตรและตัวเลขบาลานซ์อยู่ `src/shared/` ที่เดียว** — ค่าของ Domain ใดที่ทีมยังไม่เคาะ **ห้ามเดาใส่** (ใส่เมื่อเคาะแล้วพร้อมอ้างเอกสาร)
5. **ทุกการเปลี่ยนเงิน = แถว `economy_ledger` + `telemetry_events` ใน Tx เดียวกัน** (ใช้ทำรายงาน Meta รายสัปดาห์)

## 2. โครงสร้างโฟลเดอร์ (มีแล้วใน repo)

```text
src/
├── shared/                    # ใช้ร่วม Client/Server: balance-config.ts, protocol.ts (message + Zod + Ack), state.ts (Colyseus state)
├── server/
│   ├── index.ts               # bootstrap: โหลดโมดูล → mount routes → Colyseus
│   ├── rooms/TownRoom.ts      # Room กลาง: ผูก message ของทุกโมดูลเข้า router เดียว (validate Zod + ack)
│   ├── core/                  # แกนกลาง (ไม่รู้จักกติกาเกม)
│   │   ├── config.ts          #   env + Zod
│   │   ├── module.ts          #   interface GameModule / MessageDef (`JobDef` ยังไม่มี — มากับ scheduler)
│   │   └── registry.ts        #   registerModule + ตรวจชื่อ message ต้องขึ้นต้นด้วย id โมดูล
│   ├── db/
│   │   ├── index.ts           #   pool + drizzle
│   │   └── schema/            #   core.ts (แกนกลาง) + <domain>.ts (เพิ่มตามโมดูล) → index.ts re-export
│   └── modules/               # หนึ่ง Domain/กลุ่มฟีเจอร์ = หนึ่งโฟลเดอร์
│       ├── index.ts           #   registerAllModules() — เพิ่มโมดูล 1 บรรทัด
│       └── world/             #   ตัวอย่างโมดูลเล็กสุด (Domain A: นาฬิกาโลก + GET /api/world)
└── client/                    # Phaser + Preact (ออกแบบแยก)
```

**ตารางที่มีแล้ว:** แกนกลาง `players` (+`shield_until`, `last_seen_at`), `economy_ledger` (+`balance_after`, `ref_type/ref_id`, `idempotency_key UNIQUE`), `telemetry_events` (`db/schema/core.ts`) · Demo `farm_tiles`, `inventory_items`, `market_items`, `theft_events` (`db/schema/demo.ts`, #41 — โครงเท่านั้น ตัวเลขเกมอยู่ `BALANCE`) · บิล `bills` + เหตุการณ์ผู้เล่น `player_events` (Absence Summary) + `inventory_items.moved_at` (#81) · ฟาร์ม `farm_plots` (แปลง→เจ้าของ) + `farm_tiles` แบบเวลาจริง (`planted_at`, `last_harvest_at`, `waterings`) + `players.stamina/stamina_at` (#76) + ประวัติการใช้ Stamina `stamina_events(player_id, action, amount, points, created_at)` (#75 — นับย้อน 24 ชม. เฉพาะงานผลิต · #132) · เวลาโลก `world_meta` (epoch ตรง 04:00 ไทย + `world_seed`), `weather_days` (1 แถว/วันจริง), `job_runs(job, period_key)` PK (`db/schema/world.ts`, #40) · เวลาทุกคอลัมน์ `timestamptz` · ตารางของ Domain ใหม่เพิ่มที่ `db/schema/<domain>.ts` พร้อม migration ของ PR ที่เพิ่มโมดูลนั้น

## 3. วิธีเพิ่มโมดูลของ Domain ใหม่

1. สร้าง `src/server/modules/<id>/index.ts` ส่งออก `GameModule { id, domain, routes?, messages?, jobs? }` (ดู `modules/world` เป็นแม่แบบ)
2. ตรรกะธุรกิจเขียนเป็น **service ล้วน** (ไม่ import Colyseus) ให้ทดสอบได้ — message handler เป็นแค่ตัวเรียก service
3. message ตั้งชื่อ `<id>.<action>` (เช่น `market.sell`) — เพิ่ม schema ของ `data` ใน `ClientMessages` ของ `src/shared/protocol.ts` แล้วใช้ตัวเดียวกันใน `MessageDef` · ผิดรูปแบบ router ปฏิเสธเอง (`ack {ok:false, code:"invalid_payload"}`) · ปฏิเสธแบบตั้งใจให้โยน `GameError(code)` (เพิ่ม code ใน `AckCode`) · ตัวเลขใน schema ใช้ `uint(max)`/`posInt(max)` เสมอ
4. **เงินและทรัพย์สิน (มีแล้ว #41):** เขียนใน `withTx(db, async (tx) => …)` (`db/tx.ts` — retry deadlock/serialization และชนกุญแจกันซ้ำ) · เงินเปลี่ยนได้ทางเดียวคือ `changeCash(tx, {playerId, delta, reason, refType?, refId?, idempotencyKey?})` (`db/ledger.ts`) ซึ่งอัปเดตยอด + เขียน ledger ในคำสั่งเดียวกัน · เงินไม่พอ → `GameError("ledger.insufficient_funds")` ทั้ง Tx ยกเลิก · งานตามรอบต้องใส่ `idempotencyKey` เสมอ (รันซ้ำไม่เบิ้ล — ใช้แทนตาราง `idempotency_keys` แยก) · `auditCash()` ตรวจยอด = ผลรวม ledger · เทสต์ใช้ `createMemoryDb()` (PGlite ไม่ต้องเปิด Docker) · **ยังไม่มี:** ตัวบันทึก `telemetry_events`
5. **งานตามรอบ (มีแล้ว #40):** โมดูลประกาศ `jobs: [{ name: "<id>.<งาน>", periodMs, run(tx, period) }]` → scheduler กลาง (`core/scheduler.ts`) tick ทุก `SCHEDULER_TICK_SECONDS` · งวด n เริ่ม epoch + n×periodMs (วันจริง = ตัดรอบ 04:00, Bin 6 ชม. = 04/10/16/22) · ทำทีละงวดใน Tx เดียวกับ INSERT `job_runs` → ซ้ำไม่ได้, ปิด server แล้วไล่งวดที่ตกหล่นครบ, พัง = ลองใหม่ tick หน้า · เงินในงานต้องใช้ `idempotencyKey` ที่มี period · มีแล้ว: `world.weather` (ทุกวันจริง), `market.shippingBin` (ทุก 6 ชม. — ค้างครบ `BALANCE.shippingBin.minDwellGameDays`, คิดราคาแบบ integral slippage และอัปเดต `market_items.supply_s` ใน Tx เดียวกัน, ราคา × ดาว × ฤดูหนาว − ค่าสะดวก `feeRatio`), `market.billing` (ทุก 04:00 — ค่าปรับ → Auto-Pay → เตือน → ยึด ตามกติกาจาก #80 ผ่าน `BillingRules` · โมดูลอื่นออกบิลด้วย `issueBill()`) · Absence Summary = `absenceSummary(db, playerId, since)` (`db/events.ts`) รวมยอด Bin/บิล/ค่าปรับ/ของที่ถูกยึด/คำเตือน/ถูกขโมย — endpoint รอ auth (#37)
6. **บูต server:** เปิด DB + migration (`db/open.ts` — dev ต่อไม่ได้ใช้ PGlite แทน, production หยุด) → `initWorld` → scheduler → HTTP/WS · ปฏิทิน/อากาศอ่านจาก `runtime()` · `GET /api/world` = ปฏิทิน + อากาศวันนี้/พรุ่งนี้ + เวลาตัดรอบถัดไป
   - **ดูแล server (มีแล้ว #43):** `GET /health` (200 พร้อม · 503 DB ไม่ตอบใน 2 วิ หรือกำลังปิด — ไม่บอกรายละเอียดภายใน) · **log** ผ่าน `core/log.ts` (`log.info/warn/error(msg, fields)` — production เป็น JSON บรรทัดละเหตุการณ์, dev อ่านง่าย, เลือกด้วย `LOG_FORMAT`; log ของ Colyseus เข้าทางเดียวกัน · ห้ามใส่ token/อีเมล) · **ปิดแบบนุ่มนวล:** SIGINT/SIGTERM → `/health` 503 + หยุด scheduler โดยรองานรอบที่กำลังรันให้จบ → ตัดผู้เล่นออกจากห้อง → ปิด DB pool → exit 0 · ค้างเกิน `SHUTDOWN_TIMEOUT_SECONDS` บังคับปิด · `docker-compose.yml`: Postgres ฟังแค่ `127.0.0.1` + รหัสผ่านจาก `.env` (`POSTGRES_PASSWORD`) + `restart: unless-stopped` · ลอง: `pnpm try:ops` · ยังไม่มี: backup `pg_dump` ทุกคืน (ปลายทางนอกเครื่องรอเคาะ — issue แยก)
7. ตารางใหม่ → `db/schema/<id>.ts` + export ใน `schema/index.ts` + `pnpm db:generate` และ commit ไฟล์ migration
8. ค่าบาลานซ์ → หัวข้อใหม่ใน `src/shared/balance-config.ts` **เฉพาะค่าที่ทีมเคาะแล้ว** พร้อมคอมเมนต์อ้างเอกสาร
9. ตามกฎ `AGENTS.md`: อัปเดต Feature Map/README/Open Questions ใน PR เดียวกัน

**ข้อห้ามข้ามโมดูล:** โมดูลไม่ import โมดูลอื่นตรงๆ ให้เรียกผ่านฟังก์ชันที่ export จาก `index.ts` ของโมดูลนั้น (จุดเชื่อมข้าม Domain ดูที่ [`13-domain-dependency-matrix.md`](../core/13-domain-dependency-matrix.md))

## 4. Protocol กลาง (สัญญาที่ FE ใช้)

- **Realtime (Colyseus):** Client→Server `<module>.<action>` + ซอง `{reqId, data}` (Zod, ห้ามฟิลด์เกิน); Server→Client `ack {reqId, name, ok, code?}` ทุกคำสั่ง (รวมชื่อที่ไม่รู้จัก → `unknown_message`) — `code` เป็น enum `AckCode` ไม่มีข้อความ error ดิบ + State patch 20 Hz + event ต่อโมดูล — ทั้งหมดอยู่ใน [`src/shared/protocol.ts`](../../src/shared/protocol.ts), state class ใน [`src/shared/state.ts`](../../src/shared/state.ts)
- **ทางเข้าเดียว** `src/server/core/dispatch.ts`: rate limit รวมต่อผู้เล่น → ตรวจซอง/Zod → rate limit ต่อ message (`MessageDef.rateLimit` เช่น `npc.talk`) → **คิวต่อผู้เล่น ทำทีละคำสั่ง** (เต็ม → `busy`) → handler → ack · ขนาด payload จำกัดที่ WebSocket (`maxPayload`) · ขีดจำกัดทางเทคนิคตั้งใน env (`WS_MAX_PAYLOAD_BYTES`, `CMD_RATE_PER_SEC`, `CMD_BURST`, `CMD_QUEUE_MAX`) `[จูน]`
- **REST `/api/*`:** แต่ละโมดูล mount route ผ่าน `routes(router)` (ตอนนี้มี `GET /api/world`)
- ชนิดข้อมูลทุกตัวนิยามด้วย Zod ใน `src/shared` ใช้ร่วมสองฝั่ง
- **เดิน (มีแล้ว #38):** Client ส่ง `movement.move {dx, dy}` (-1/0/1) เฉพาะตอนทิศเปลี่ยน · server ขยับทุก tick 20 Hz ชนกำแพง/ขอบแมป (ไถลตามกำแพง, ชิดพอดี, ไม่ทะลุแม้ lag) และเหยียบประตู = ย้ายแมป · ตัวอ่านแมป + ฟิสิกส์อยู่ `src/shared/tilemap.ts` (client ใช้ทำนายการเดินได้) · server โหลด `public/game/maps/*.tmj` ตอนบูต (เลเยอร์ `Collision` tile/object, `Zones` spawn/door — ประตูชี้ไปแมป/จุดที่ไม่มี = บูตไม่ขึ้น) · `PlayerState { zone, x, y, facing, moving, away }` · หลุดเน็ต = ตัวละครค้าง `away` รอ `RECONNECT_SECONDS` แล้วค่อยหาย · ส่ง `move {x,y}` แบบเก่า = `unknown_message` · ⚠️ ความเร็ว/กล่องชน **ยังไม่เคาะ** ใช้ค่าชั่วคราวใน env `[จูน]`
- **ล็อกอิน + ตัวละคร (มีแล้ว #37 · มติข้อ 0.4–0.5):** โมดูล `account` (HTTP เท่านั้น) — Google Login แบบ Authorization Code + PKCE ขอ scope `openid` อย่างเดียว (เก็บแค่ `google_sub` **ไม่เก็บอีเมล**) · id_token รับตรงจาก token endpoint ของ Google จึงไม่ต้องตรวจลายเซ็นตามเอกสาร Google แต่ตรวจ `iss`/`aud`/`exp` · session = token สุ่มใน cookie `hs_session` (HttpOnly, SameSite=Lax, Secure เมื่อ https) เก็บใน DB เป็น sha256 · สคริปต์ใช้ `Authorization: Bearer` / `client.auth.token` แทน cookie · **หลายที่อยู่:** `GOOGLE_REDIRECT_URIS` + `AUTH_ALLOWED_ORIGINS` (คั่นด้วย `,`) เลือก redirect URI ตาม origin ที่เข้ามา · หลัง Funnel ตั้ง `TRUST_PROXY=1` · cookie ใช้ได้เฉพาะ origin ที่อนุญาต (กัน CSRF/Cross-Site WebSocket Hijacking) · ตาราง `accounts` (1 บัญชี = 1 ตัวละคร: `player_id` unique) / `sessions` / `character_archive` · API: `GET /api/auth/google` → callback, `GET /api/auth/me`, `POST /api/auth/logout`, `POST /api/character {name,appearance}`, `PATCH /api/character/appearance {appearance}`, `DELETE /api/character` · `appearance` มีเพศ `male|female|unspecified`, สีผิว/ตา/ผม, ทรงผม, หมวก/แว่น, เสื้อ, ท่อนล่าง, รองเท้า; เป็น cosmetic-only ไม่มีข้อจำกัดเสื้อผ้าตามเพศ · validate ด้วย Zod + DB CHECK ใน `players.appearance` (JSONB) · การแก้ผ่าน API ใช้ session เดิมและ same-origin guard; GET session/character คืนค่า appearance · ตัวเลือกจาก creator ยังไม่ sync เป็น in-game sprite/Colyseus state · ผลเป็นรหัส `account.*` (`AccountCode` ใน `src/shared/protocol.ts`) · **ห้องเกม:** `TownRoom.onAuth` ต้องล็อกอิน + มีตัวละคร (ไม่ผ่าน = join ถูกปฏิเสธด้วย `JoinErrorCode` 4401/4403/4400) → `MessageContext.playerId` เป็นของจริง · เข้าจากแท็บ/เครื่องใหม่ → อันเก่าโดนตัดด้วย `CloseCode.replaced` (รวมอันที่รอต่อกลับ) · **ลบตัวละคร:** ห้ามถ้ามีบิลค้าง/ติดคุก (คุกยังไม่มีระบบ → พอร์ต `DeleteGuards.isJailed` = false) · ลบซ้ำต้องรอ `CHARACTER_DELETE_COOLDOWN_HOURS` `[จูน]` · ลบแล้วล้างหมด (FK cascade) เหลือชื่อใน `character_archive` ไว้ทำ Hall of Fame (`F4`) · ออนไลน์อยู่ถูกตัดด้วย `CloseCode.characterDeleted` · ลองบนเครื่อง: `DEV_LOGIN=1` (`pnpm dev` ตั้งให้) มี `POST /api/auth/dev-login {devId}` — production บูตไม่ผ่านถ้าเปิด · `pnpm try:auth`
- **ชุดเริ่มต้น (มีแล้ว #78 · มติ #64):** สร้างตัวละคร → ใน Tx เดียวกัน (`account/starter.ts`): เครื่องมือไม้ครบชุด `WOOD_TOOL_SET` (จอบ/บัวรดน้ำ/ขวาน/อีเต้อ/เคียว — `tool.<ชนิด>.wood` ช่องละ 1 ชิ้น) + เมล็ด `BALANCE.starter.seedSlot` ของ**ฤดูตอนสร้าง** × `seedCount` + เงิน `coins` ผ่าน `changeCash` (กุญแจ `starter:<playerId>` แจกซ้ำไม่ได้) + แปลงว่างแรกในแมปเริ่มต้น (`farm.assignPlotTx` — แย่งแปลงพร้อมกันข้ามไปแปลงถัดไป · เต็ม = สร้างได้แต่ไม่มีแปลง + log warn) · แจกพัง = ไม่สร้างตัวละคร · ลบแล้วสร้างใหม่ = ชุดใหม่ + แปลงคืนตาม cascade · ของตั้งต้นห้ามโอน/ขายยังไม่เคาะ → ไม่ล็อก · ดูของตัวเอง: `GET /api/character` → `{name, cash, plots, backpack}` · error ที่ไม่ดักใน `/api` ตอบ JSON `internal_error` (ไม่ส่งหน้า HTML/stack) · ลอง: `pnpm try:starter`
- **ขโมยผักแบบร่าย (มีแล้ว #83 ส่วน 1 · โมดูล `crime`):** `crime.steal {tileX,tileY}` ที่ช่องตรงหน้า (แปลงคนอื่น · ผักสุก · บัญชีอายุ ≥ `antiAlt.minAccountAgeHours` นับจาก `accounts` · ไม่มีเกราะ `players.shield_until` · ไม่เกินเพดาน) → หัก Stamina `stealCast` ทันที (ไม่คืน) + ส่ง `crime.raidAlert {zone,plot,tileX,tileY,endsAt}` ถึงเจ้าของที่ออนไลน์ (**ไม่มีข้อมูลตัวโจร**) · การร่ายเก็บใน RAM · tick ของห้อง (20 Hz) ส่งงานเข้าคิวคำสั่งของโจร: ครบ `castSecondsCrop` = เก็บทั้งต้นใส่กระเป๋าโจร (ใช้ `farm.harvestTileTx` ตัวเดียวกับเจ้าของเก็บ — ดาวสุ่มตามสภาพต้น) · ห่างเป้าเกิน `actions.rangeTiles` ช่อง (8 ทิศ) / ย้ายแมป / หลุด = `outOfRange` · `crime.stealCancel` = `cancelled` · ตอนจบล็อกแถวเหยื่อก่อนแล้วตรวจผักยังอยู่ (ไม่อยู่ = `interrupted`) → เพดาน (เต็ม = `blocked`) → กระเป๋าเต็ม = `backpackFull` · ผลส่ง `crime.raidEnded` (เจ้าของ) / `crime.castEnded` (โจร) · `theft_events` 1 แถวต่อการร่าย 1 ครั้งทุกผล (Absence Summary อ่านจากตรงนี้) · เกณฑ์ "ใช้ Stamina ≥ 50 ใน 24 ชม." ใช้กับโจรด้วย (มติ 2026-12-11) — ตรวจก่อนเริ่มร่ายผ่าน `productiveStaminaLast24h` รวม `stamina_events.points` (`antiAlt.productiveActions` + ปลูก/เก็บเกี่ยว) ไม่นับร่ายขโมย/หวด/รดช่องที่ยังเปียก (มติ 2026-12-14 · #132) · ไม่ผ่าน = `crime.new_account` · ยังไม่ตั้งเกราะหลังโดนปล้น (`4–6 ชม.` ยังไม่เคาะค่าเดียว) · ลอง: `pnpm try:theft`
- **หวดไล่ + ของหล่น + ของบนพื้น (มีแล้ว #83 ส่วน 2 · โมดูล `crime` + `inventory`):** `crime.swat {tileX,tileY}` ที่ช่องตรงหน้า ต้องมีผู้เล่นยืนอยู่ (ไม่มี = `crime.no_target`, ยังอมตะ = `crime.target_immune` — ทั้งสองกรณี**ไม่หัก Stamina**) · ระหว่างร่ายขโมยหวดไม่ได้ · ใช้คูลดาวน์เดียวกับเครื่องมือ (`actions.cooldownSeconds`) · หัก Stamina `swat` → อมตะ `swat.hitImmunitySeconds` (จองแบบ sync ก่อน await — หวดพร้อมกันหลายคนผ่านคนเดียว) → ถ้ากำลังร่ายขโมย = ตัดร่าย (`interrupted`) → กระเด็นตามทิศที่คนหวดหัน `swat.knockbackTiles` ช่อง (ระบบเดิน `movement.knockback`: ชนรั้ว/กำแพงหยุดชิด, ปลายทางทับประตู = ไม่กระเด็น กันวาร์ป) → ช้า `swat.slowMultiplier` นาน `swat.slowSeconds` (`movement.slow`) → ส่ง `crime.swatted {slowUntil,dropped}` ถึงคนโดน · นับครั้งแยกตาม (คนหวด, คนโดน) ใน RAM: ครบ `swat.hitsToDrop` ภายใน `swat.hitsWindowSeconds` = ของที่โจรขโมยจาก**ฟาร์มของคนหวด**ที่ยังไม่ได้คืน (`theft_events.recovered_qty < qty`, ไม่จำกัดเวลา — มติ 2026-12-11) และยังอยู่ในกระเป๋าโจร หล่นลง `ground_items` ที่ช่องที่โจรยืน (ชนิดเดียวกัน **ดาวไม่เกิน `theft_events.star`** ที่ขโมยไป กันไอดีรองโอนของดาวสูงให้ไอดีหลัก · ดาวสูงก่อน) · เจ้าของเก็บได้คนเดียว `dropOwnerOnlyPickupSeconds` วิ แล้วใครก็เก็บได้ · แถว `theft_events` ที่ถูกนำมาคิดปิดเป็นคืนครบ (`recovered_qty = qty`) แม้โจรจะขาย/ใช้ไปแล้ว = ไม่หล่นซ้ำ · `inventory.pickup {tileX,tileY}` ช่องตรงหน้าหรือช่องที่ยืน เก็บกองเก่าสุดที่ไม่ได้จองให้คนอื่น (`inventory.nothing_here` / `inventory.reserved`) · ของบนพื้นอยู่ใน state ห้อง `ground` (ซิงก์ทุกคน) · ลำดับล็อก: `farm_tiles` → `players` (เรียง id) → `inventory_items` → `theft_events` → `ground_items` (ยกเว้น `inventory.pickup` ล็อกของพื้นก่อนกระเป๋า — ปลอดภัยเพราะฝั่งหล่นของแค่ INSERT แถวใหม่) · ของบนพื้นหายเมื่อครบ `theft.groundDespawnSeconds` หลังหล่น · ขโมย Shipping Bin มีแล้ว #128: ตรวจ `type = store name = shippingBin`, ซ่อนใน plot ของเจ้าของ; เริ่มร่าย 45 วิ, สุ่มชนิดหนึ่ง, เพดาน 20%, จบรอบ 1 ครั้ง/6 ชม., กระเป๋าเต็ม rollback · ของหล่นของจาก Bin ใช้ `theft_events.target = "shippingBin"` และกติกาหวดเดิม · บอดี้การ์ดมีแล้ว (#133 + `F1` โมดูล `contracts` + ตาราง `guard_contracts` พร้อม Escrow `/api/contracts`): นับ hits รวมกันระหว่างเจ้าของฟาร์มและบอดี้การ์ดที่สัญญายัง `active` และไม่หมดอายุ (`startsAt <= now < endsAt`) ครบ `hitsToDrop` หล่นของจองให้เจ้าของฟาร์ม 60 วิ; สัญญายกเลิก/หมดอายุ = หมดสิทธิ์ทันที · ลอง: `pnpm try:swat`
- **Action ทำฟาร์ม (มีแล้ว #76):** `farm.till` / `farm.water` / `farm.plant` / `farm.fertilize` / `farm.harvest` ส่ง `{tileX, tileY, itemId?}` · server ตรวจตามลำดับ: คูลดาวน์ (`BALANCE.actions` 0.5 วิ ร่วมทุก Action, พลาดไม่นับ) → **ช่องตรงหน้า** จากตำแหน่ง/ทิศใน state ของ server (รดน้ำใช้ช่องที่ยืนได้ด้วย) → ช่องอยู่ในแปลง (object `type = plot` ใน `Zones`) → แปลงเป็นของเรา (`farm_plots`) → สถานะช่อง/ไอเทมในกระเป๋า → Stamina → เขียนช่องดิน + กระเป๋า + Stamina **ใน Tx เดียว** · ack `farm.*` (`src/shared/protocol.ts`) · กติกาล้วน (Stamina #75, การโต #51, ดาว #52, กระเป๋า #77, ปุ๋ย #79) เป็นพอร์ต `FarmRules` (`modules/farm/rules.ts`) — ต่อของจริงครบทุกตัว: การโต #51 (`shared/crop-growth.ts` · server ส่ง `seasonEndMs` จากฤดูตอนหว่าน → เหี่ยวแล้ว `farm.harvest` = กวาดต้น ได้ผักเน่า · หว่านผิดฤดู = `farm.wrong_season`), ดาว #52, กระเป๋า #77 (`shared/inventory.ts`), ปุ๋ย #79 (`shared/fertilizer.ts` · ใส่ก่อนหว่าน 1 ครั้ง/รอบ · ทำปุ๋ย = `inventory.makeCompost {bags}` ไม่ใช้ช่องดิน/Stamina · ผักเน่าไม่พอ = `inventory.not_enough_rotten` · ลองด้วย `pnpm try:fertilizer`), Stamina #75 (ฟื้น lazy + หักค่าแรง + เขียนประวัติ `stamina_events` ใน Tx เดียวกัน) · ดินชุ่ม = การรดแต่ละครั้ง + วันฝน/พายุ/หิมะใน `weather_days` · ลองด้วย `pnpm try:farm` · ผ่านห้องจริงต้องล็อกอิน (#37) — สร้างตัวละครแล้วได้แปลงอัตโนมัติ (#78)
- **ฝาก/ถอนที่เก็บ (มีแล้ว #202):** `inventory.deposit {tileX, tileY, slot, itemId, qty}` / `inventory.withdraw {tileX, tileY, id, qty}` · server ดูชนิดที่เก็บจาก object `type = store` ในแมปเอง → ระยะ (ช่องตรงหน้า/ช่องที่ยืน + ชั้น) → เจ้าของแปลง → รับของชนิดนี้ไหม → ความจุ → ย้ายใน Tx เดียว · อายุผักเดินต่อ (`aged_seconds`) · `moved_at` = ตอนฝาก (Bin ใช้นับเวลาค้าง) · รายการ + ความจุดูได้จาก `GET /api/character` → `stores` · แมปจริง (`farm-lane-1`) ยังไม่ได้วางที่เก็บ มีแค่ `dev-sandbox` / `dev-house` · ค่าไฟตู้เย็น + ตู้ไม่เย็นตอนค้างจ่ายรอ #80 · ลองด้วย `pnpm try:storage`
- **เรือ/ตกปลา I1 server vertical slice (#212):** `boat.enter` / `boat.exit` บังคับขึ้นลงที่ `boatDock` และเรือเดินเฉพาะ `Water`/`Boatable` รวม sea tiles ใน Ground; การชนขอบพายเรือผ่านช่องต่อแมปได้ · `fishing.cast` ตรวจ fishing zone + boat requirement offshore/reef แล้วเริ่ม server-driven wait/hook/fight (`fishing.progress` / `fishing.hook` / `fishing.control` / `fishing.cancel`); server tick ตัดสิน catch/escape (`fishing.catch` / `fishing.escaped`) และใส่ `fish.*` (1–3★) เข้ากระเป๋า + เพิ่ม Fishing XP ใน Tx เฉพาะเมื่อจับสำเร็จ · ค่าคุมปลา/แรงสายเป็น tunable playtest defaults (`FISHING_PLAYTEST`) ไม่ใช่สเปกล็อก · client `TownScene` วาด tile layers ของแมปจริงและ BoatState ที่ server sync; `FishingMinigame` แสดงสถานะจาก server และ HUD แสดงท่าเรือ/โซน · reconnect ออกจริงส่งเรือกลับ dock; reset charter cycle เรียก `resetBoatsToDock` · ผู้เล่นหลายคนใช้เรือคนละลำและ BoatState/intent แยกด้วย sessionId · BoatFacing รองรับ 8 ทิศสำหรับ art #260 · telemetry `boat.tripStart`, `boat.tripEnd`, `fishing.catch` เก็บ zone/item/rarity/star · ปลาเปิดขายใน C1 และร้านมิ้นท์ด้วยฐานราคาตัวเลือก A (`BALANCE.fish.baseSellPrice`) และหมวด `wildAndFish` ([`i1-fish-base-price-proposal`](../proposals/i1-fish-base-price-proposal.md)); เบ็ด/เหยื่อ/อุปกรณ์, Stamina, 4–5★ และ character sprite ยังไม่อยู่ใน slice นี้

## 4.1 โครงโฟลเดอร์ตามเฟส (จองที่ไว้ — สร้างเมื่อเฟสเริ่ม)

แต่ละโฟลเดอร์มี README บอกว่าใส่อะไร/ตั้งชื่ออย่างไร เพื่อให้ทีมที่เข้ามาทีหลังวางไฟล์ตรงที่เดียวกัน

| เฟส (ตาม README) | ที่วางงาน | README |
| :--- | :--- | :--- |
| **M1 Core Loop** | โมดูล `account`, `movement`, `farming`, `inventory` · Client `scenes/`, `net/`, `ui/`, `systems/` · แมปแรก + tileset + ตัวละคร | [`modules`](../../src/server/modules/README.md), [`client`](../../src/client/README.md), [`public/game`](../../public/game/README.md), [`art`](../../art/README.md) |
| **M2 Economy & Land** | โมดูล `market`, `land` · สูตรใน `src/shared/formulas/` · `scripts/weekly-meta.sql` | [`shared`](../../src/shared/README.md), [`scripts`](../../scripts/README.md) |
| **M3 Risk & Defense** | โมดูล `crime` | [`modules`](../../src/server/modules/README.md) |
| **M4 Social/Pets/Forest** | โมดูล `livestock`, `gathering`, `town` · แมปภายในอาคารเพิ่ม | [`modules`](../../src/server/modules/README.md), [`public/game`](../../public/game/README.md) |

- **ไฟล์ทดสอบ:** วางคู่กับโค้ดเป็น `*.test.ts` (เลือก Vitest ตอนเริ่ม M1)
- **ภาพ:** ต้นฉบับ `.aseprite` ใน `art/` (Git LFS) → Export ไป `public/game/` ซึ่ง Vite เสิร์ฟที่ `/game/...`
- **แมป:** อาคารแต่ละหลังเป็นแมป Tiled แยก ประตูเป็น object `type = door` (กติกาเต็มใน README ของ `public/game`)

## 5. งานโครงสร้างที่ค้าง (ไม่ขึ้นกับการเคาะฟีเจอร์)

1. ~~เดินแบบ server-authoritative + collision grid จาก Tiled `.tmj`~~ ✅ #38 (เหลือ: บันทึกตำแหน่งลง DB ตอนออก — รอ auth #37)
2. Auth: **Google Login** (มติข้อ 0.4) ผูก `playerId` ใน `MessageContext` + ลบตัวละครตามข้อ 0.5 (เกณฑ์กัน Alt `BALANCE.antiAlt` เลื่อนไปหลัง MVP)
3. ~~Rate limit ต่อ socket/บัญชี + จำกัดขนาด payload~~ ✅ #39 (ต่อ session ตอนนี้ — เปลี่ยนเป็นต่อบัญชีอัตโนมัติเมื่อมี auth เพราะ key ใช้ `playerId` ก่อน)
4. สคริปต์รายงาน Meta รายสัปดาห์ (`scripts/weekly-meta.sql`) จาก `economy_ledger`/`telemetry_events`
5. ชุดทดสอบ service (Vitest) + CI รัน `typecheck` และ `verify-docs`
6. FE: โครง scene/UI + client ของ protocol กลาง (ออกแบบหลังเอกสารนี้)

---

## ภาคผนวก: ร่างต่อ Domain (**ไม่ผูกมัด** — รอทีมเคาะ)

ใช้เป็นจุดตั้งต้นพูดคุยเท่านั้น ตัวเลขทั้งหมดอ้างเอกสารที่เคาะแล้ว; ข้อที่ยังไม่เคาะระบุไว้

| Domain/โมดูล | แนวทางทาง tech | ติดอะไรอยู่ |
| :--- | :--- | :--- |
| `B` farming/inventory | พืชโตแบบ lazy จาก `planted_at`; ความสดคำนวณตอนอ่านจาก `aged_seconds` + `aged_at` × ตัวคูณที่เก็บ (`shared/spoilage.ts` #53 · `star` ใน DB = ดาวตอนเก็บเกี่ยว ดาวที่ขาย/แสดงใช้ `freshView()`) (กระเป๋า 48 ชม., คลัง ×0.5, ตู้เย็นหยุด — `14` ข้อ 1.1); ของใน Backpack/Silo/Barn ปลอดขโมย | `Q7` เคาะ MVP แล้ว — ตัวเลขพืชต่อช่องเคาะแล้ว (`14` ข้อ 1.1) ชื่อพืชรอ #49 |
| `C1` market | Integral Slippage ในแคช RAM + แถวตลาดล็อก `FOR UPDATE` + ledger ใน Tx เดียว (สูตรตาม `17`); Shipping Bin ตัดรอบทุก `6 ชม.จริง` (`BALANCE.shippingBinCutoffHours`) หักค่าสะดวก `10%` | สูตรเคาะแล้วใน `17`; `Q4` ปิดแล้ว (ค่าใน `BALANCE.antiAlt`, `seizureAndAuction`) |
| `D1/D3` theft | ร่ายแบบช้า (`20 วินาที`/ต้น, `45 วินาที` Shipping Bin, `09`) เก็บ channel ใน RAM, ตรวจระยะจากตำแหน่ง server, Damage Cap `25%`/24 ชม.จริง **นับรวมต่อฟาร์มเหยื่อ** (ไม่นับ Shipping Bin/แผงหน้าฟาร์ม) นับจากตารางเหตุการณ์ขโมย, Shield `4–6 ชม.` (ค่าใน `BALANCE.theft`) | ✅ นิยามฐานเคาะแล้ว 2026-12-11: นับเป็นต้น ปัดลง (`theftCapAllows()` ใน `src/shared/crime.ts`) · หน้าต่าง 24 ชม. นับย้อนจากตอนร่าย (เคาะแล้ว) · ร่ายผักมีแล้ว (#83 ส่วน 1) · หวดไล่ + ของหล่น + ของบนพื้นมีแล้ว (#83 ส่วน 2) · ขโมย Bin แยกไป #128 |
| `H` livestock | ตามกฎเดียวกับ farming (lazy จากเวลา) | `Q5` ยังไม่เคาะ |
| `E4/H7` ตกแต่ง/ม้า | ตาราง `placed_items` + เพดานช่อง | `Q10`, นอก MVP |
| ที่ดิน/ห้องฟาร์ม | ผูก `roomId` กับ `districtId` เพื่อขยาย Elastic Districts; ย้ายแปลงคนไม่ออนไลน์เข้า Archive หลัง `BALANCE.inactiveArchiveDays` | `Q3` ปิดแล้ว (ดู `docs/game-design/15`) |
