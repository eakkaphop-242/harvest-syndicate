# 12 — Web Browser 2D Tech Stack & Art Asset Pipeline (Less is More Edition)

เอกสารนี้ล็อกสถาปัตยกรรม **Web Browser 2D แบบ "Less is More"** — **โปรเจกต์เดียว, Process เดียว, Deploy ก้อนเดียว, และ Database ก้อนเดียว** เพื่อลดความซับซ้อนในการพัฒนาของทีม แต่ยังรองรับทั้งเกมที่มี **57 ระบบย่อย** และการเก็บสถิติ **สรุป Meta รายสัปดาห์ (Weekly Balance Report)**

---

## 1. สถาปัตยกรรม "Single Unified App" (ไม่ต้องแยก FE/BE, ตัด Redis ทิ้ง)

ใช้ **TypeScript + Node.js โปรเจกต์เดียว (`package.json` เดียว)** รันทั้งหน้าเว็บเกม, HTTP API, WebSocket, และ Game Loop ใน Process เดียวบน Port เดียว:

| ส่วนประกอบ | เทคโนโลยีที่เลือก | เหตุผลแบบ Less is More |
| :--- | :--- | :--- |
| **โครงสร้างโปรเจกต์** | **Single TS App (`src/shared`, `src/client`, `src/server`)** | ไม่ต้องแยก Repo หรือแยก Deploy FE/BE; แชร์ TypeScript/Zod schemas ข้ามฝั่งได้ทันที |
| **Game Engine (2D Client)** | **Phaser 3** (+ Vite build) | จัดการ Tilemap (`.tmj`), Camera, Y-Sorting, Day/Night Lighting, Animation ได้ไวกว่าเขียน Canvas เองหลายสัปดาห์ |
| **UI Overlay (HUD & Menus)** | **Preact (หรือ HTML/CSS เบาๆ)** | ไม่ต้องแบก Library UI หนักๆ; วาดหน้าต่างตลาด, ตารางภาษี/จำนำ, กระเป๋า และ **ฟอนต์ภาษาไทยคมชัด** ทับบน Canvas |
| **Server & Real-time Socket** | **Node.js + Express/Fastify + Colyseus** *(ฝังใน HTTP Server ตัวเดียวกัน)* | เสิร์ฟทั้งไฟล์เว็บ Static, REST API และ Authoritative WebSocket (`20 Hz`) บน Port เดียว (ไม่ติด CORS); ใช้ Colyseus จัดการ Room/Delta Sync/Reconnect แทนการเขียน Socket เอง 500+ บรรทัด |
| **Real-Time State & Clock** | **In-Memory RAM (ตัด Redis ออก!)** | ตำแหน่งเดิน, นาฬิกาโลก (`A1`), และราคาตลาดปัจจุบันเก็บใน RAM ของ Node Process ได้เลย แล้วค่อย Sync ลง DB — ไม่ต้องดูแล Redis |
| **Database ก้อนเดียว** | **PostgreSQL 16+ (+ Drizzle ORM)** | เลือก Postgres ก้อนเดียวเพราะฟีเจอร์ใหญ่ (57 ระบบ): รองรับ ACID Transaction (ประมูล/จำนำ/สัญญาไม่ชนกัน) และ **Query วิเคราะห์ข้อมูลขนาดใหญ่เพื่อสรุป Meta รายสัปดาห์** โดยไม่ Lock เกม |
| **Shared Logic (`src/shared/`)** | TypeScript + **Zod** | เก็บ `balance-config.ts`, สูตรตลาด/ภาษี, Item/Crop/Pet Definitions ใช้ร่วมกันทั้งหน้าบ้าน-หลังบ้าน และปรับตัวเลข Meta รายสัปดาห์ได้ที่จุดเดียว |

---

## 2. โครงสร้างการทำงานฝั่ง Server & Weekly Meta Analytics

1. **Client ส่งแค่ Intent, Server เป็นคนตัดสิน (Authoritative):**
   - Client ส่งคำสั่งเช่น `MoveInput`, `UseTool(tileX, tileY)`, `StartSteal(targetId)`
   - Server ตรวจระยะเดิน, Stamina, ระยะเวลาร่ายขุด/ขโมย, AI หมาเฝ้าแปลง/ตำรวจ, และสุ่มดรอปของทั้งหมด
2. **แยก Real-Time RAM Loop ออกจาก PostgreSQL Transaction:**
   - **In-Memory Loop (`20 Hz` tick):** การเดิน, Light PvP, ตรวจสายตาตำรวจ, ตกปลา, ขุดเหมือง, World Clock
   - **PostgreSQL Transaction:** การซื้อขายตลาด, จ่ายภาษี, จำนำ/ไถ่ถอน, ประมูล, Shipping Bin Staggered Cutoff (`6 ชม.`) — ใช้ DB Transaction + Row Lock (`SELECT ... FOR UPDATE`) กันเงินเบิ้ลหรือประมูลชนกัน
3. **Weekly Meta & Balance Summary (สรุปผลรายสัปดาห์จาก PostgreSQL):**
   - บันทึก **`telemetry_events` & `economy_ledger`** สำหรับทุกธุรกรรมสำคัญ (พืชที่ปลูก/ขาย, ราคาตลาดเฉลี่ย, รายได้ปศุสัตว์/ตกปลา/ของป่า, อัตราขโมยสำเร็จ vs โดนจับติดคุก, เงินเข้า vs เงินออกจากระบบ)
   - มี **Weekly SQL Report / Script** สรุปทุกสัปดาห์ให้ทีมดูว่าสายไหน OP, พืชไหนล้น/ร้าง, หรือโจรเก่ง/อ่อนเกินไป แล้วแก้ตัวเลขใน `src/shared/balance-config.ts` ได้ทันที
4. **No Menu-Pause Rule (แนว Stardew Multiplayer):**
   - เวลาในเซิร์ฟเวอร์เดินต่อเนื่องแม้ผู้เล่นเปิดหน้าต่าง UI หรือกำลังตกปลา เพื่อป้องกันการเปิดเมนูหลบโจร/ตำรวจ

---

## 3. สเปกงานภาพ & Asset Pipeline (2D Pixel Art for Web)

### 3.1 การแสดงผลและสัดส่วนบน Browser
- **Logical Viewport:** `480x270 px` หรือ `640x360 px` (อัตราส่วน `16:9` แล้ว Scale ขึ้นเต็มจอแบบ Pixel-Perfect)
- **Phaser Config บังคับ:** `pixelArt: true`, `roundPixels: true`, `antialias: false` + CSS `image-rendering: pixelated`
- **Mood & Lighting:** กลางวันสีสดใสอบอุ่น → กลางคืน/ฝน/ตลาดมืด Tint น้ำเงินเข้ม + **Point Light** (เสาไฟ, ตะเกียง, ไฟฉายตำรวจ)

### 3.2 มาตรฐานขนาด Sprite & งบ Animation
- **Tileset พื้นฐาน:** `64x64 px` (**64px Hi-bit — มติเจ้าของงาน 2026-12-17**, เดิม 32px ← 16px; ขนาดอื่นในหัวข้อนี้ที่ยังเขียนเป็น 32px ให้คูณ 2 จนกว่าจะอัปเดตเป็นรายไฟล์)
- **ตัวละครผู้เล่น & NPC (`E2` Modular Paper-Doll):** Canvas **`64x64 px`** (ตัวละคร `32x64`) ทุก Layer (`Base`, `Pants`, `Shirt`, `Hair`, `Hat`, `Tool`, `Shoulder Pet`)
- **Animation ขั้นต่ำต่อ 1 ทิศ (4 ทิศหลัก — ดูรายละเอียด Action ทั้งหมดใน [`16-character-actions-and-crafting.md`](../game-design/16-character-actions-and-crafting.md)):**
  - `Idle` (2 เฟรม), `Walk` (4 เฟรม), `Sneak` (4 เฟรม), `Swing_Tool` (3 เฟรม), `Water_Pour` (2–3 เฟรม), `Channel_Interact` (2–3 เฟรม), `Fish_Cast/Reel`, `Carry` (4 เฟรม), `Hurt_Knockback` (1–2 เฟรม)
- **พืชผล (`B1`, `B3`):** `32x32 px` (`32x64 px` สำหรับพืชสูง/ไม้ยืนต้น) 4–5 ระยะโต + เฟรมเหี่ยว/เน่า
- **สัตว์ (`06-livestock-and-pets.md`):** ปศุสัตว์ใหญ่ `48x48`–`64x64 px`, ไก่/หมา/แมว `32x32 px`, หนู/นก `16x16`–`24x24 px`

### 3.3 Hybrid UI (โลก Pixel Art + UI ภาษาไทยคมชัด)
- **World & Canvas:** Pixel Art 100% (รวมกรอบ Tile เล็งช่อง, ไอคอน `!` `?` หัวใจ บนหัวตัวละคร)
- **HUD & Pop-up Windows (Preact / HTML+CSS Overlay):** กรอบ 9-Slice Pixel Art (`border-image`) + ฟอนต์ภาษาไทยคมชัดไม่ตกสระ

### 3.4 เครื่องมือผลิต Asset & การโหลดบนเว็บ
- **Aseprite** (เก็บ `.aseprite` ใน Git LFS → Export Texture Atlas `.png` + `.json`) + **Tiled Map Editor** (`.tmj` Layer: `Ground`, `Water`, `Paths`, `Collision`, `YSortObjects`, `LightSources`, `Zones`)
- **Bundle Budget:** หน้าโหลดแรก MVP ไม่เกิน **5–10 MB**; รองรับ Mouse/Keyboard เป็นหลัก + Virtual D-Pad บนเบราว์เซอร์มือถือ

---

## 4. Infrastructure & Deployment (จบใน VPS 1 เครื่อง + 1 DB)

- **Local Dev:** ใช้แค่ **Node.js 20+**, **PostgreSQL 16+** (ลงเครื่องหรือ Docker 1 ตัว), และ `npm run dev` คำสั่งเดียว (ไม่ต้องเปิด Redis, ไม่ต้องรันหลาย Terminal)
- **Production (ผู้เล่นจริงเริ่ม 3–4 คน เพดานไม่ถึง 50 คน เล่นใน office — มติเจ้าของงาน 2026-12-10; สเปกเดิมเผื่อไว้ 300+ คน ):**
  - **✅ ที่รัน Demo/MVP = เครื่องใน office + Tailscale Funnel** *(มติเจ้าของงาน 2026-12-10 รอทีมยืนยัน — ใช้ของฟรีทั้งหมด · เลือก "ลอง B ก่อน" หลังเทียบ 4 ทาง: Render+Neon / office+Funnel / office+โดเมนจริงชี้ IP LAN / office+`.local`)*
    - เครื่องใน office 1 เครื่องรัน **Node App (`1 Process`) + PostgreSQL (`1 DB`)** ด้วย Docker Compose (restart อัตโนมัติ)
    - **Tailscale Funnel** เปิดเกมออกเน็ตเป็น `https://<เครื่อง>.<tailnet>.ts.net` (https ฟรี ที่อยู่ไม่เปลี่ยน · ผู้เล่นไม่ต้องลง Tailscale) → ใช้เป็น callback ของ **Google Login** ได้ (Google ไม่รับ IP ในวง LAN)
    - **เครื่องไม่ต้องเปิด 24/7:** โลกใช้ lazy evaluation + `job_runs` ไล่งวดที่ตกหล่นตอนเปิดเครื่อง (`19` ข้อ 0) — ปิดเครื่อง = แค่เล่นไม่ได้ ไม่มีอะไรเสีย
    - **สำรองข้อมูล:** `pg_dump` ทุกคืน + ก่อน migration/รีเซ็ต → เก็บ **นอกเครื่อง** (ปลายทางรอเคาะ) + ซ้อม restore
    - **ต้องเช็กกับฝ่าย IT ก่อน:** อนุญาตให้รัน server + เปิด tunnel ออกเน็ตจากเครื่องใน office ไหม
    - **ต้องทดสอบก่อนใช้จริง (issue spike):** WebSocket ของ Colyseus ผ่าน Funnel ได้ไหม (ยังไม่มีเอกสารยืนยันชัด), Google Login ผ่าน `ts.net`, เงื่อนไขแผนฟรีของ Tailscale (Personal/noncommercial, Funnel ยังเป็น beta)
    - **ทางสำรองถ้า Funnel ไม่ผ่าน:**
      - **เล่นแค่ใน office:** โดเมนจริงชี้ IP ในวง LAN (DuckDNS ฟรี — ต้องลองว่า Google รับ / หรือซื้อโดเมน ~300–400 บาท/ปี) + ใบรับรอง Let's Encrypt แบบ DNS → เร็วสุด ไม่เปิดอะไรออกเน็ต
      - **เล่นจากบ้านด้วย:** Cloudflare Tunnel + โดเมน · หรือ cloud ฟรี Render + Neon (สิงคโปร์ · CPU 0.1 ต้องวัด)
      - โค้ดเหมือนกันทุกทาง ย้ายด้วย dump/restore
    - **ทางเข้า LAN (เพิ่มทีหลังถ้าจำเป็น):** เริ่มด้วย Funnel ที่อยู่เดียวทั้งใน/นอก office → ถ้า spike วัดแล้วคนใน office หน่วง ค่อยเปิดทางเข้าที่สองเป็นโดเมนจริงชี้ IP ในวง LAN (เกม+DB เดียวกัน) · **โค้ดต้องรองรับหลายที่อยู่ตั้งแต่แรก:** รายการ origin ที่อนุญาต + Google redirect URI หลายอัน จาก env *(มติเจ้าของงาน 2026-12-10)*
    - **ห้ามใช้ `.local` / IP ตรงๆ:** Google Login ไม่รับ (ต้อง https + โดเมนสาธารณะ ยกเว้น `localhost` ตอน dev)
  - *สเปกเดิม (เผื่อคนเยอะ):* 1 Linux VPS `2–4 vCPU / 4–8 GB RAM` Region สิงคโปร์ หลัง Caddy/Nginx (`HTTPS + wss://`)
- **ลำดับขึ้นโค้ด Milestone 1:**
  1. Init `package.json` เดียว (`src/shared`, `src/client`, `src/server`) + Drizzle + PostgreSQL schema
  2. ตั้งค่า Express/Fastify + Colyseus + Vite/Phaser 3 (`32x32` Tiled test map) บน Port เดียว
  3. เพิ่ม Server World Clock (In-Memory) + เดิน/ปลูก/เก็บเกี่ยวลง PostgreSQL + `telemetry_events`
  4. เพิ่ม Preact/HTML HUD Overlay + Weekly Meta Summary query ตัวแรก
