# 19 — Tech Foundation (โครงสร้างระบบที่ไม่ผูกกับกติกาเกม)

เอกสารนี้วาง **โครงสร้างเทคนิคกลาง** ให้แต่ละ Domain (`A–I`) เสียบเข้ามาเป็นโมดูลได้ทีละตัว **โดยไม่ต้องรอทีมเคาะฟีเจอร์ครบ** และไม่เดาตัวเลข/กติกาเกมที่ยังไม่เคาะ
สแตกตาม [`12-tech-stack-and-art-pipeline.md`](12-tech-stack-and-art-pipeline.md): Node/TS โปรเจกต์เดียว + Colyseus ฝัง + PostgreSQL ก้อนเดียว (ไม่มี Redis)
โค้ดโครงนี้มีอยู่แล้วใน `src/` และทดสอบแล้ว — ส่วนกติกาเกมให้ดูภาคผนวก (ร่าง ไม่ผูกมัด)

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
├── shared/                    # ใช้ร่วม Client/Server: balance-config.ts, schemas.ts (Zod, Ack)
├── server/
│   ├── index.ts               # bootstrap: โหลดโมดูล → mount routes → Colyseus
│   ├── TownRoom.ts            # Room กลาง: ผูก message ของทุกโมดูลเข้า router เดียว (validate Zod + ack)
│   ├── core/                  # แกนกลาง (ไม่รู้จักกติกาเกม)
│   │   ├── config.ts          #   env + Zod
│   │   ├── module.ts          #   interface GameModule / MessageDef / JobDef
│   │   └── registry.ts        #   registerModule + ตรวจชื่อ message ต้องขึ้นต้นด้วย id โมดูล
│   ├── db/
│   │   ├── index.ts           #   pool + drizzle
│   │   └── schema/            #   core.ts (แกนกลาง) + <domain>.ts (เพิ่มตามโมดูล) → index.ts re-export
│   └── modules/               # หนึ่ง Domain/กลุ่มฟีเจอร์ = หนึ่งโฟลเดอร์
│       ├── index.ts           #   registerAllModules() — เพิ่มโมดูล 1 บรรทัด
│       └── world/             #   ตัวอย่างโมดูลเล็กสุด (Domain A: นาฬิกาโลก + GET /api/world)
└── client/                    # Phaser + Preact (ออกแบบแยก)
```

**ตารางแกนกลาง (มีแล้ว):** `players`, `economy_ledger`, `telemetry_events` — ตารางของ Domain เพิ่มที่ `db/schema/<domain>.ts` พร้อม migration ของ PR ที่เพิ่มโมดูลนั้น

## 3. วิธีเพิ่มโมดูลของ Domain ใหม่

1. สร้าง `src/server/modules/<id>/index.ts` ส่งออก `GameModule { id, domain, routes?, messages? }` (ดู `modules/world` เป็นแม่แบบ)
2. ตรรกะธุรกิจเขียนเป็น **service ล้วน** (ไม่ import Colyseus) ให้ทดสอบได้ — message handler เป็นแค่ตัวเรียก service
3. message ตั้งชื่อ `<id>.<action>` (เช่น `market.sell`) พร้อม Zod schema; ผิดรูปแบบ router ปฏิเสธเอง (`ack {ok:false, error:"invalid_payload"}`)
4. **เพิ่มเมื่อมีโมดูลแรกที่ใช้จริง (ยังไม่สร้างไว้ล่วงหน้า):** ตัวช่วยทรานแซกชัน `withTx` (retry deadlock), ตัวบันทึก `economy_ledger`/`telemetry_events`, scheduler งานตามรอบ 24 ชม.จริงที่ idempotent และไล่รอบที่ตกหล่นหลัง restart, ตารางกันคำสั่งเงินซ้ำ (`idempotency_keys`) — กติกา: เงิน/ของ/ที่ดินต้องเปลี่ยนใน Tx เดียวพร้อมแถว ledger
5. ตารางใหม่ → `db/schema/<id>.ts` + export ใน `schema/index.ts` + `pnpm db:generate` และ commit ไฟล์ migration
6. ค่าบาลานซ์ → หัวข้อใหม่ใน `src/shared/balance-config.ts` **เฉพาะค่าที่ทีมเคาะแล้ว** พร้อมคอมเมนต์อ้างเอกสาร
7. ตามกฎ `AGENTS.md`: อัปเดต Feature Map/README/Open Questions ใน PR เดียวกัน

**ข้อห้ามข้ามโมดูล:** โมดูลไม่ import โมดูลอื่นตรงๆ ให้เรียกผ่านฟังก์ชันที่ export จาก `index.ts` ของโมดูลนั้น (จุดเชื่อมข้าม Domain ดูที่ [`13-domain-dependency-matrix.md`](../core/13-domain-dependency-matrix.md))

## 4. Protocol กลาง (สัญญาที่ FE ใช้)

- **Realtime (Colyseus):** Client→Server `<module>.<action>` + payload (Zod); Server→Client `ack {name, ok, error?}` ทุกคำสั่ง + State patch 20 Hz + event ต่อโมดูล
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
2. Auth: บัญชี/session token ผูกกับ `playerId` ใน `MessageContext` (เกณฑ์กัน Alt-Account ตามมติ `Q4` อยู่ใน `BALANCE.antiAlt`)
3. Rate limit ต่อ socket/บัญชี + จำกัดขนาด payload
4. สคริปต์รายงาน Meta รายสัปดาห์ (`scripts/weekly-meta.sql`) จาก `economy_ledger`/`telemetry_events`
5. ชุดทดสอบ service (Vitest) — CI รัน `typecheck` และ `verify-docs` มีแล้วที่ `.github/workflows/ci.yml` (เพิ่ม `pnpm test` เมื่อมี Vitest)
6. FE: โครง scene/UI + client ของ protocol กลาง (ออกแบบหลังเอกสารนี้)

---

## ภาคผนวก: ร่างต่อ Domain (**ไม่ผูกมัด** — รอทีมเคาะ)

ใช้เป็นจุดตั้งต้นพูดคุยเท่านั้น ตัวเลขทั้งหมดอ้างเอกสารที่เคาะแล้ว; ข้อที่ยังไม่เคาะระบุไว้

| Domain/โมดูล | แนวทางทาง tech | ติดอะไรอยู่ |
| :--- | :--- | :--- |
| `B` farming/inventory | พืชโตแบบ lazy จาก `planted_at`; ความสดคำนวณจาก `harvested_at` (24–48 ชม.จริง, `15`); ของใน Backpack/Silo/Barn ปลอดขโมย | `Q7` เคาะ MVP แล้ว — ตัวเลขพืชต่อชนิดยังไม่มี |
| `C1` market | Integral Slippage ในแคช RAM + แถวตลาดล็อก `FOR UPDATE` + ledger ใน Tx เดียว (สูตรตาม `17`); Shipping Bin ตัดรอบทุก `6 ชม.จริง` (`BALANCE.shippingBinCutoffHours`) หักค่าสะดวก `10%` | สูตรเคาะแล้วใน `17`; `Q4` ปิดแล้ว (ค่าใน `BALANCE.antiAlt`, `seizureAndAuction`) |
| `D1/D3` theft | ร่ายแบบช้า (`20 วินาที`/ต้น, `45 วินาที` Shipping Bin, `09`) เก็บ channel ใน RAM, ตรวจระยะจากตำแหน่ง server, Damage Cap `25%`/24 ชม.จริง **นับรวมต่อฟาร์มเหยื่อ** (ไม่นับ Shipping Bin/แผงหน้าฟาร์ม) นับจากตารางเหตุการณ์ขโมย, Shield `4–6 ชม.` (ค่าใน `BALANCE.theft`) | เหลือ **นิยามฐาน "ผลผลิตที่โตแล้ว" และจุดเริ่มหน้าต่าง 24 ชม. (`Q2`)** — ควรทำเป็นฟังก์ชันเดียวใน `src/shared` |
| `H` livestock | ตามกฎเดียวกับ farming (lazy จากเวลา) | `Q5` ยังไม่เคาะ |
| `E4/H7` ตกแต่ง/ม้า | ตาราง `placed_items` + เพดานช่อง | `Q10`, นอก MVP |
| ที่ดิน/ห้องฟาร์ม | ผูก `roomId` กับ `districtId` เพื่อขยาย Elastic Districts; ย้ายแปลงคนไม่ออนไลน์เข้า Archive หลัง `BALANCE.inactiveArchiveDays` | `Q3` ปิดแล้ว (ดู `docs/game-design/15`) |
