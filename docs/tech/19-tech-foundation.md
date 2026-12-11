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
| 2 | เวลาโลก | **Lazy evaluation** (ไม่ tick ทั้งโลก): ผักโต/ความสด/ราคาตลาดฟื้น คำนวณตอนอ่าน · **อากาศรายวันบันทึกลง DB** ตอนคำนวณครั้งแรก (lazy ต้องอิงข้อมูลที่ไม่เปลี่ยน) · tick 20 Hz ใช้เฉพาะการเดิน/ร่ายขโมย/หวดไล่ · epoch ของโลกเก็บใน DB ไม่ใช่ env |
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

**ตารางที่มีแล้ว:** แกนกลาง `players` (+`shield_until`, `last_seen_at`), `economy_ledger` (+`balance_after`, `ref_type/ref_id`, `idempotency_key UNIQUE`), `telemetry_events` (`db/schema/core.ts`) · Demo `farm_tiles`, `inventory_items`, `market_items`, `theft_events` (`db/schema/demo.ts`, #41 — โครงเท่านั้น ตัวเลขเกมอยู่ `BALANCE`) · บิล `bills` + เหตุการณ์ผู้เล่น `player_events` (Absence Summary) + `inventory_items.moved_at` (#81) · เวลาโลก `world_meta` (epoch ตรง 04:00 ไทย + `world_seed`), `weather_days` (1 แถว/วันจริง), `job_runs(job, period_key)` PK (`db/schema/world.ts`, #40) · เวลาทุกคอลัมน์ `timestamptz` · ตารางของ Domain ใหม่เพิ่มที่ `db/schema/<domain>.ts` พร้อม migration ของ PR ที่เพิ่มโมดูลนั้น

## 3. วิธีเพิ่มโมดูลของ Domain ใหม่

1. สร้าง `src/server/modules/<id>/index.ts` ส่งออก `GameModule { id, domain, routes?, messages?, jobs? }` (ดู `modules/world` เป็นแม่แบบ)
2. ตรรกะธุรกิจเขียนเป็น **service ล้วน** (ไม่ import Colyseus) ให้ทดสอบได้ — message handler เป็นแค่ตัวเรียก service
3. message ตั้งชื่อ `<id>.<action>` (เช่น `market.sell`) — เพิ่ม schema ของ `data` ใน `ClientMessages` ของ `src/shared/protocol.ts` แล้วใช้ตัวเดียวกันใน `MessageDef` · ผิดรูปแบบ router ปฏิเสธเอง (`ack {ok:false, code:"invalid_payload"}`) · ปฏิเสธแบบตั้งใจให้โยน `GameError(code)` (เพิ่ม code ใน `AckCode`) · ตัวเลขใน schema ใช้ `uint(max)`/`posInt(max)` เสมอ
4. **เงินและทรัพย์สิน (มีแล้ว #41):** เขียนใน `withTx(db, async (tx) => …)` (`db/tx.ts` — retry deadlock/serialization และชนกุญแจกันซ้ำ) · เงินเปลี่ยนได้ทางเดียวคือ `changeCash(tx, {playerId, delta, reason, refType?, refId?, idempotencyKey?})` (`db/ledger.ts`) ซึ่งอัปเดตยอด + เขียน ledger ในคำสั่งเดียวกัน · เงินไม่พอ → `GameError("ledger.insufficient_funds")` ทั้ง Tx ยกเลิก · งานตามรอบต้องใส่ `idempotencyKey` เสมอ (รันซ้ำไม่เบิ้ล — ใช้แทนตาราง `idempotency_keys` แยก) · `auditCash()` ตรวจยอด = ผลรวม ledger · เทสต์ใช้ `createMemoryDb()` (PGlite ไม่ต้องเปิด Docker) · **ยังไม่มี:** ตัวบันทึก `telemetry_events`
5. **งานตามรอบ (มีแล้ว #40):** โมดูลประกาศ `jobs: [{ name: "<id>.<งาน>", periodMs, run(tx, period) }]` → scheduler กลาง (`core/scheduler.ts`) tick ทุก `SCHEDULER_TICK_SECONDS` · งวด n เริ่ม epoch + n×periodMs (วันจริง = ตัดรอบ 04:00, Bin 6 ชม. = 04/10/16/22) · ทำทีละงวดใน Tx เดียวกับ INSERT `job_runs` → ซ้ำไม่ได้, ปิด server แล้วไล่งวดที่ตกหล่นครบ, พัง = ลองใหม่ tick หน้า · เงินในงานต้องใช้ `idempotencyKey` ที่มี period · มีแล้ว: `world.weather` (ทุกวันจริง), `market.shippingBin` (ทุก 6 ชม. — ค้างครบ `BALANCE.shippingBin.minDwellGameDays`, ราคา × ดาว × ฤดูหนาว − ค่าสะดวก `feeRatio`, ตัวคูณตลาดรอ #82), `market.billing` (ทุก 04:00 — ค่าปรับ → Auto-Pay → เตือน → ยึด ตามกติกาจาก #80 ผ่าน `BillingRules` · โมดูลอื่นออกบิลด้วย `issueBill()`) · Absence Summary = `absenceSummary(db, playerId, since)` (`db/events.ts`) รวมยอด Bin/บิล/ค่าปรับ/ของที่ถูกยึด/คำเตือน/ถูกขโมย — endpoint รอ auth (#37)
6. **บูต server:** เปิด DB + migration (`db/open.ts` — dev ต่อไม่ได้ใช้ PGlite แทน, production หยุด) → `initWorld` → scheduler → HTTP/WS · ปฏิทิน/อากาศอ่านจาก `runtime()` · `GET /api/world` = ปฏิทิน + อากาศวันนี้/พรุ่งนี้ + เวลาตัดรอบถัดไป
7. ตารางใหม่ → `db/schema/<id>.ts` + export ใน `schema/index.ts` + `pnpm db:generate` และ commit ไฟล์ migration
8. ค่าบาลานซ์ → หัวข้อใหม่ใน `src/shared/balance-config.ts` **เฉพาะค่าที่ทีมเคาะแล้ว** พร้อมคอมเมนต์อ้างเอกสาร
9. ตามกฎ `AGENTS.md`: อัปเดต Feature Map/README/Open Questions ใน PR เดียวกัน

**ข้อห้ามข้ามโมดูล:** โมดูลไม่ import โมดูลอื่นตรงๆ ให้เรียกผ่านฟังก์ชันที่ export จาก `index.ts` ของโมดูลนั้น (จุดเชื่อมข้าม Domain ดูที่ [`13-domain-dependency-matrix.md`](../core/13-domain-dependency-matrix.md))

## 4. Protocol กลาง (สัญญาที่ FE ใช้)

- **Realtime (Colyseus):** Client→Server `<module>.<action>` + ซอง `{reqId, data}` (Zod, ห้ามฟิลด์เกิน); Server→Client `ack {reqId, name, ok, code?}` ทุกคำสั่ง (รวมชื่อที่ไม่รู้จัก → `unknown_message`) — `code` เป็น enum `AckCode` ไม่มีข้อความ error ดิบ + State patch 20 Hz + event ต่อโมดูล — ทั้งหมดอยู่ใน [`src/shared/protocol.ts`](../../src/shared/protocol.ts), state class ใน [`src/shared/state.ts`](../../src/shared/state.ts)
- **ทางเข้าเดียว** `src/server/core/dispatch.ts`: rate limit รวมต่อผู้เล่น → ตรวจซอง/Zod → rate limit ต่อ message (`MessageDef.rateLimit` เช่น `npc.talk`) → **คิวต่อผู้เล่น ทำทีละคำสั่ง** (เต็ม → `busy`) → handler → ack · ขนาด payload จำกัดที่ WebSocket (`maxPayload`) · ขีดจำกัดทางเทคนิคตั้งใน env (`WS_MAX_PAYLOAD_BYTES`, `CMD_RATE_PER_SEC`, `CMD_BURST`, `CMD_QUEUE_MAX`) `[จูน]`
- **REST `/api/*`:** แต่ละโมดูล mount route ผ่าน `routes(router)` (ตอนนี้มี `GET /api/world`)
- ชนิดข้อมูลทุกตัวนิยามด้วย Zod ใน `src/shared` ใช้ร่วมสองฝั่ง
- **เดิน:** Client ส่งทิศทาง ไม่ส่งตำแหน่ง (ตอนนี้ `TownRoom` ยังเชื่อตำแหน่ง client — เป็นงานค้างข้อแรกด้านล่าง)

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

1. เดินแบบ server-authoritative + collision grid จาก Tiled `.tmj`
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
| `B` farming/inventory | พืชโตแบบ lazy จาก `planted_at`; ความสดคำนวณจาก `harvested_at` + ตัวคูณที่เก็บ (กระเป๋า 48 ชม., คลัง ×0.5, ตู้เย็นหยุด — `14` ข้อ 1.1); ของใน Backpack/Silo/Barn ปลอดขโมย | `Q7` เคาะ MVP แล้ว — ตัวเลขพืชต่อช่องเคาะแล้ว (`14` ข้อ 1.1) ชื่อพืชรอ #49 |
| `C1` market | Integral Slippage ในแคช RAM + แถวตลาดล็อก `FOR UPDATE` + ledger ใน Tx เดียว (สูตรตาม `17`); Shipping Bin ตัดรอบทุก `6 ชม.จริง` (`BALANCE.shippingBinCutoffHours`) หักค่าสะดวก `10%` | สูตรเคาะแล้วใน `17`; `Q4` ปิดแล้ว (ค่าใน `BALANCE.antiAlt`, `seizureAndAuction`) |
| `D1/D3` theft | ร่ายแบบช้า (`20 วินาที`/ต้น, `45 วินาที` Shipping Bin, `09`) เก็บ channel ใน RAM, ตรวจระยะจากตำแหน่ง server, Damage Cap `25%`/24 ชม.จริง **นับรวมต่อฟาร์มเหยื่อ** (ไม่นับ Shipping Bin/แผงหน้าฟาร์ม) นับจากตารางเหตุการณ์ขโมย, Shield `4–6 ชม.` (ค่าใน `BALANCE.theft`) | เหลือ **นิยามฐาน "ผลผลิตที่โตแล้ว" และจุดเริ่มหน้าต่าง 24 ชม. (`Q2`)** — ควรทำเป็นฟังก์ชันเดียวใน `src/shared` |
| `H` livestock | ตามกฎเดียวกับ farming (lazy จากเวลา) | `Q5` ยังไม่เคาะ |
| `E4/H7` ตกแต่ง/ม้า | ตาราง `placed_items` + เพดานช่อง | `Q10`, นอก MVP |
| ที่ดิน/ห้องฟาร์ม | ผูก `roomId` กับ `districtId` เพื่อขยาย Elastic Districts; ย้ายแปลงคนไม่ออนไลน์เข้า Archive หลัง `BALANCE.inactiveArchiveDays` | `Q3` ปิดแล้ว (ดู `docs/game-design/15`) |
