# Harvest Syndicate — Shared AI & Engineering Rules (`AGENTS.md`)

กฎกลางฉบับนี้มีผลกับ **AI Agent ทุกตัว** และ **สมาชิกทีมทุกคน** ที่เข้ามาวิเคราะห์ ออกแบบ หรือเขียนโค้ดใน Repository `harvest-syndicate` เพื่อให้งานทุกส่วนไปในทิศทางเดียวกันและไม่พังสมดุลข้ามระบบ

---

## 1. ภาพรวมที่ล็อกไว้แล้ว (Non-Negotiable Baseline)

- **Genre & Vision:** เกมปลูกผัก 2D Multiplayer แนว **Cozy Farming + Dynamic Market + Risk-Reward (สายขาว vs สายมืด) + Harsh Economy + Town Politics**
- **Platform & Tech Stack (`docs/tech/12-tech-stack-and-art-pipeline.md` — Less is More):**
  - **Web Browser 2D แบบ Single Unified App** (`package.json` เดียว: `src/shared/`, `src/client/`, `src/server/` — ไม่แยก Deploy FE/BE)
  - **Client:** TypeScript + Vite + **Phaser 3** (`pixelArt: true`, Tiled `.tmj`) + **Preact / HTML+CSS UI Overlay** (รองรับภาษาไทยคมชัด)
  - **Server & DB:** Node.js/TS + **Express/Fastify + Colyseus** (ฝังใน HTTP Server เดียวกัน, Authoritative `20 Hz` Room Sync, **No Menu-Pause**, เก็บ World Clock & Real-Time State ใน RAM — **ตัด Redis ออก**) + **PostgreSQL 16+ ก้อนเดียว** (ACID Economy Transactions + Weekly Meta Telemetry)
- **Art Standard (`docs/05-art-controls-ui-spec.md`, `docs/tech/12-tech-stack-and-art-pipeline.md`):**
  - 2D 3/4 Top-Down Pixel Art (**64px Hi-bit — มติเจ้าของงาน 2026-12-17 แทน 32px**: Tileset `64x64 px`; ขนาดตัวละคร/ต้นไม้/อาคาร/สัตว์ให้คูณ 2 จากเลข 32px เดิมในเอกสารสเปก — ตัวเลขสุดท้ายเคาะตอนได้ภาพจริง · asset เดิมที่ยังเป็น 32px ต้องทำใหม่ ห้ามขยายด้วยมือแล้วอ้างว่าเสร็จ)
  - ไฟล์ใน `art/` และ `public/game/` เก็บใน git ปกติ (LFS ติด billing — มติ 2026-12-11) · ภาพนิ่งผัก/ไอคอนทำจาก Gemini ผ่าน `pnpm pixelize` ได้ ([`docs/references/22`](docs/references/22-ai-art-prompt-guide.md))
  - **ห้ามทำภาพ/อาร์ตขึ้นเองด้วย SVG, CSS, canvas, primitive shapes, emoji หรือ placeholder วาดมือ** เมื่อผู้ใช้ต้องการภาพประกอบ, sprite, character preview หรือ art asset ที่ควรเป็นงานภาพจริง; ให้บอกผู้ใช้ตรง ๆ ว่าต้องการไฟล์/ภาพส่วนไหน พร้อมสเปกที่จำเป็น แล้วรอให้ผู้ใช้สร้างหรือส่งภาพมา
  - ทำได้เฉพาะการเตรียม/ประมวลผล asset ที่ผู้ใช้ส่งมา ตาม pipeline ของ repo (เช่น crop, pixelize, cleanup, slice, arrange) โดยรักษาต้นฉบับและระบุสถานะ WIP; ห้ามอ้างว่าการจัดวางหรือการทำ placeholder เป็น art ที่เสร็จแล้ว
  - UI ใช้ HTML/CSS สำหรับ layout และ controls ได้ แต่ห้ามวาดตัวละครหรือภาพประกอบด้วยโค้ดเพื่อทดแทน art ที่ยังไม่มี; หากไม่มี asset ให้ใช้พื้นที่ว่าง/ข้อความระบุ asset ที่รออยู่ และขอภาพจากผู้ใช้ก่อนทำ preview ภาพจริง
  - Art direction ของ UI ยึดภาพอบอุ่นแบบ Cozy Farm RPG: pixel-art mood, กรอบ/ป้าย/ปุ่มไม้, parchment และ earth tones, ใบไม้/เถาวัลย์ และใช้กรอบ 9-slice ตาม [`docs/05-art-controls-ui-spec.md` §3.1](docs/05-art-controls-ui-spec.md). ตกแต่งทั้งหมดต้องมาจาก art asset ที่ผู้ใช้/ทีม art ส่งและอนุมัติ; หากขาด ให้แจ้งรายการและเปิด Art Asset issue พร้อม prompt แทนการวาดเอง

---

## 2. แกนสมดุลของเกมที่ห้ามละเมิด (5 Core Guardrails)

1. **No Permanent Invulnerability / No Immortal Economy:** ห้ามออกแบบระบบที่ทำให้พืช/ปศุสัตว์อมตะตลอดกาล หรือกันโจร/ภาษีได้ 100% แบบถาวรโดยไม่มีค่าบำรุงรักษา (Upkeep)
2. **Preserve Time & Stamina Bottleneck:** ห้ามเพิ่ม NPC ช่วยทำงานฟาร์มอัตโนมัติแทนผู้เล่น (เช่น Tom/Rose ใน Hay Day) และห้ามเพิ่มระบบจ่ายเงินข้ามเวลา เพราะจะทำลายตลาดจ้างงานระหว่างผู้เล่น
3. **Fluid White vs Dark Alignment:** ห้ามล็อกสายอาชีพถาวร ทุกบทบาทต้องเปลี่ยนได้จากการกระทำจริง
4. **Separate Livestock vs Companion Pets (`docs/game-design/06-livestock-and-pets.md`):** ปศุสัตว์ (`H1–H3`) มีความเสี่ยงทางเศรษฐกิจ แต่สัตว์เลี้ยงคู่ใจ (`H4–H6`: หมา/แมว/หนู/นก) ห้ามโดนฆ่าทิ้งหรือขโมยถาวร
5. **Server Authority & Exploit Resistance:** ห้ามเชื่อถือ Client สำหรับเงิน, ระยะเดิน, RNG, Cooldown, หรือ Transaction; ทุกดีไซน์เศรษฐกิจต้องผ่านเช็กช่องโหว่ Alt-Account (`Q4`)

---

## 3. กติกาการทำงานของ AI เมื่อเข้ามาแก้ไขหรือวิเคราะห์ระบบ

1. **เช็กสถานะและโครงสร้าง Domain ก่อนคิดหรือเขียนโค้ด:**
   - อ่าน [`docs/core/00-feature-map.md`](docs/core/00-feature-map.md) และ [`docs/core/01-open-questions.md`](docs/core/01-open-questions.md) เสมอ
   - เมื่อเริ่มรับผิดชอบ Domain ใด หรือวิเคราะห์ขอบเขตงาน (`src/shared`, `src/server`, `src/client`, `Art`) ให้ใช้ Skill `domain-structure-analyzer`
   - หากฟีเจอร์ยังเป็นสถานะ `ยังไม่จบ`, `ยังไม่กลม`, หรือ `ต้องทำสูตร` **ห้าม** คิดตัวเลข/กติกาไปล็อกเองเงียบๆ ในโค้ดโดยไม่สรุปสเปกหรือระบุสมมติฐานให้ชัดเจน
1.1 **งานภาพผัก/ไอคอน (ระยะโต, ผลผลิต, ซองเมล็ด):** ใช้ Skill `crop-art` (`.agents/skills/crop-art/SKILL.md`) — น้องแนบรูปจาก Gemini ในคอมเมนต์ issue ผัก ส่วน AI รัน `pnpm art:sweep`, ดูภาพ, ตอบคอมเมนต์, เปิด PR (ใส่น้องเป็น co-author)
2. **เมื่อ "เคาะ / เปลี่ยน / ปิด" Domain ใดก็ตาม ต้องวิเคราะห์ผลกระทบข้ามระบบทุกครั้ง:**
   - เปิดอ่าน [`docs/core/13-domain-dependency-matrix.md`](docs/core/13-domain-dependency-matrix.md) และใช้ Skill `domain-lock-impact`
   - รายงานให้ทีมเห็นชัดเจนว่า **กระทบ Domain ไหนบ้าง**, **ติด Open Question ข้อไหน**, และ **ต้องปรับเอกสาร/สมการใดตาม**
2.1 **เมื่อมีคนเสนอเพิ่ม/เปลี่ยนฟีเจอร์ (เช่น ร้านใหม่, NPC, อาคาร, ไอเทม, สถานะตัวละคร):**
   - ใช้ Skill `feature-proposal` ไล่ **Build Checklist 19 ข้อ** (กติกา, Server, UI, NPC, แมป/อาคาร (เข้าไปข้างในหรือซื้อหน้าตึก), ร้าน/การขาย/สต็อกตามฤดู, ไอเทม, Art, เศรษฐกิจ, คนเล่นน้อย/ออฟไลน์, Guardrails, Scope, Reset 36 วัน, ผู้เล่นอื่น, เวลา/ฤดู/อากาศ, พฤติกรรม AI, ปริมาณเนื้อหา, การสอนผู้เล่น, วัดผล/ทดสอบ) — โหมด Audit ตรวจทั้งเฟสบันทึกที่ `docs/core/21-build-matrix.md`
   - ทุกจุดที่ยังไม่ตัดสินใจ ต้องแปลงเป็น **คำถามแบบเลือกตอบ 2–4 ตัวเลือก (⭐ แนะนำเป็นข้อแรก + ผลกระทบ 1 บรรทัด)** แล้วถามผู้ใช้ หรือบันทึกลง Open Question ให้ทีมเลือก
3. **เช็กสมดุล & ช่องโหว่เสมอ:**
   - **ก่อนขอให้เจ้าของงาน/ทีมเคาะตัวเลขหรือกติกาใดๆ** ให้ใช้ Skill `reference-research` ก่อนเสมอ: หาอ้างอิงจากเกมอื่น ≥3 เกม (มีลิงก์) → แปลงเข้าสเกลเวลาเกมเรา → ไล่ผลกระทบ → **ตรวจซ้ำค่าอ้างอิงก่อนแนะนำ (รวมข้อเสนอของทีมใน `docs/proposals/`)** → ค่อยเสนอตัวเลือก พร้อมแหล่งที่ใช้ตรวจ *(มติเจ้าของงาน 2026-12-10)*
   - เมื่อออกแบบสูตรเศรษฐกิจ, ภาษี, จำนำ, รางวัล, ขโมย, หรือคุก ให้ใช้ Skill `balance-and-exploit-check` เพื่อกันการปั๊มไอดีรอง (Alt-farming) และการกดผู้เล่นใหม่จนเลิก
4. **เอกสารต้องตรงกัน 100% (Single Source of Truth):**
   - **ที่อยู่ของข้อมูล (หาให้เจอก่อนแก้):**
     | ข้อมูล | ไฟล์ |
     | :--- | :--- |
     | ฟีเจอร์ทุกตัว + สถานะ (source of truth) | [`docs/core/00-feature-map.md`](docs/core/00-feature-map.md) |
     | ตัวเลข/กติกาที่เคาะแล้ว | [`docs/core/14-time-and-core-decisions.md`](docs/core/14-time-and-core-decisions.md) ข้อ 1.1 + [`src/shared/balance-config.ts`](src/shared/balance-config.ts) |
     | สถานะโปรเจกต์: จำนวนฟีเจอร์, เกตก่อนเริ่มโค้ด, สถานะ Open Questions, Milestone, ประวัติประกาศมติ | [`docs/core/28-project-status-and-decision-log.md`](docs/core/28-project-status-and-decision-log.md) |
     | คำถามที่เปิดอยู่ (ฉบับเต็ม) | [`docs/core/01-open-questions.md`](docs/core/01-open-questions.md) |
     | ข้อเสนอที่รอเคาะ | [`docs/proposals/README.md`](docs/proposals/README.md) |
     | สารบัญเอกสาร + โครงสร้าง repo | [`docs/README.md`](docs/README.md) |
   - [`README.md`](README.md) เป็น **หน้าภาพรวม + ลิงก์เท่านั้น** (มติเจ้าของงาน 2026-12-10) — **ห้ามใส่เนื้อหางาน/ตารางฟีเจอร์/ประกาศมติลง README** ให้ใส่ในไฟล์ตามตารางบนแล้วลิงก์ · `verify-docs.py` บังคับ README ≤ 20KB และต้องลิงก์เอกสารหลักครบ
   - ทุกครั้งที่เพิ่ม/ลบ/แก้ฟีเจอร์หรือสถานะใน `docs/core/00-feature-map.md` ต้องอัปเดตจำนวนรวมใน `docs/core/28` ข้อ 1 ให้ตรง โดยใช้ Skill `spec-and-feature-sync` และรันสคริปต์ตรวจสอบ
   - **เมื่อทีมเข้ามาเคาะ/ตัดสินใจเรื่องใดก็ตาม (ปิด Open Question, เปลี่ยนตัวเลข/กติกา, เพิ่ม-ตัดฟีเจอร์, เปลี่ยน Tech Stack, เพิ่มไฟล์ `docs/`)** ต้องแก้ใน **PR เดียวกัน** เสมอ: เอกสารระบบนั้น + `docs/core/14` (ตัวเลข/กติกา) + `docs/core/28` (เกต, สถานะ Open Questions, Milestone, ประกาศมติ) + `docs/core/00` (ถ้าสถานะฟีเจอร์เปลี่ยน) + `docs/README.md` (ถ้าเพิ่ม/ย้ายไฟล์) — **README แก้เฉพาะเมื่อสรุปย่อ "สถานะตอนนี้" หรือลิงก์เอกสารหลักเปลี่ยน** · PR ที่เคาะอะไรแต่ไม่แตะ `docs/core/28` ถือว่ายังไม่พร้อม Merge
5. **โครงสร้างโค้ด (เมื่อเริ่มเขียนโค้ดจริงใน Milestone 1+):**
   - สูตรคำนวณตลาด, ภาษี, เวลาโลก, และ Data Schemas ต้องอยู่ที่ `src/shared/` เท่านั้น ห้ามก๊อปปี้สูตรแยก Client/Server
   - ระบบเงิน/คลัง/ที่ดิน/ประมูล ต้องใช้ PostgreSQL Transaction เสมอ และบันทึก `telemetry_events` เพื่อใช้สรุป Meta รายสัปดาห์

---

## 3.1 ลิขสิทธิ์ & การนำไปใช้ (ดู `LICENSE`)

- โครงการเป็นงานอาสา ไม่แสวงหากำไร และ **ไม่ใช่โอเพนซอร์ส**: AI/ผู้ร่วมงานห้ามคัดลอกโค้ด เอกสาร ดีไซน์ หรือ Asset ของโครงการออกไปใช้ในโปรเจกต์อื่น และห้ามนำงานของคนอื่นที่ไม่มีสิทธิ์เข้ามา
- ถ้าผู้ใช้/ผู้ที่ไม่ได้ร่วมพัฒนาขอนำไปใช้ ให้แนะนำให้เปิด Issue "ขออนุญาตใช้งาน" แทนการทำให้เอง
- เมื่อ Merge PR ของผู้ร่วมพัฒนาใหม่ ให้เพิ่มชื่อ GitHub ใน `CONTRIBUTORS.md` ใน PR/commit เดียวกัน

---

## 4. กติกา Git & Pull Request (PR-Only สำหรับทีมและ AI)

1. **ห้าม Push ตรงเข้า `main`:** การแก้ไขทั้งหมดจากผู้ร่วมทีม, ผู้พัฒนาภายนอก, หรือสิ่งที่ยังไม่ได้รับการยืนยันจากเจ้าของ Repo **ต้องแตก Branch แยกแล้วเปิด Pull Request (PR) เข้ามาให้ Review เท่านั้น** (ดู [`CONTRIBUTING.md`](CONTRIBUTING.md))
2. **ห้าม AI กด Merge หรือ Force-Push เอง:** AI Agent ทุกตัวห้ามสั่ง `git push origin main` จากผู้ร่วมพัฒนาอื่น และห้ามแก้ประวัติ Git (`--force`)
3. **ทุก PR ต้องระบุผลกระทบ & ผ่าน Check:** กรอก [`.github/pull_request_template.md`](.github/pull_request_template.md) พร้อมระบุ Domain ที่กระทบ และรัน `python3 .agents/skills/spec-and-feature-sync/scripts/verify-docs.py` ให้ผ่านก่อนเปิด PR เสมอ

## 5. โครงสร้าง Client UI

- คำแนะนำที่ใช้ร่วมกันระหว่าง AI ให้บันทึกใน `AGENTS.md`; `.copilot/` ไม่ใช่ตำแหน่งมาตรฐานที่ทุก Agent จะอ่าน หากมีคำสั่งเฉพาะ Copilot ให้เพิ่มใน `.github/copilot-instructions.md` โดยอ้างอิงกฎกลางแทนการคัดลอกซ้ำ
- `src/client/main.ts` เป็น composition root สำหรับเริ่ม Phaser และประสาน session/room; อย่าวาง markup หรือรายละเอียดฉากเกมทั้งหมดไว้ในไฟล์เดียว
- `src/client/ui/` เก็บ Preact screen/component โดยรับ state และ callback ผ่าน props; component แสดงผลเท่านั้น ไม่เรียก API หรือ Colyseus เอง
- `src/client/account.ts` ดูแลการเรียก account API; Phaser Scene แยกไว้ใน `src/client/scenes/`
- `src/client/styles/theme.css` เป็นแหล่งกลางของสีและ typography tokens; `base.css` ดูแล reset และ layout ร่วมของ canvas/UI; CSS เฉพาะ feature อยู่ข้าง component ใน `src/client/ui/`
- แยก component กลางเมื่อมี use case ที่ต้องใช้ซ้ำจริงอย่างน้อยสองจุด; อย่าสร้าง abstraction ล่วงหน้า
