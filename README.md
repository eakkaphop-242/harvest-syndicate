# Harvest Syndicate *(Working Title)*

<p align="center"><img src="docs/assets/keyart-ai-concept.jpg" alt="Harvest Syndicate AI concept key art — ฟาร์มขั้นบันไดกลางวัน / โจรขโมยผักกับยามถือตะเกียงกลางคืน" width="720"></p>
<p align="center"><sub>🤖 <b>Key Art จาก AI (Concept เท่านั้น)</b> — บอกอารมณ์เกม "ฟาร์มกลางวัน วางแผนกลางคืน" <b>ไม่ใช่หน้าตาในเกมจริง</b> (ภาพจาก AI ใช้เป็น concept/mood เท่านั้น ห้ามเป็น asset ในเกม — ดู <a href="docs/references/22-ai-art-prompt-guide.md">AI Art Prompt Guide</a>)</sub></p>

<p align="center"><img src="docs/assets/cover-concept.svg" alt="Harvest Syndicate pixel concept — แบบร่าง 32px Hi-bit" width="560"></p>
<p align="center"><sub>🎮 <b>แบบร่างมุมมองในเกม</b> — Pixel มุมบนเอียง วาดตามสเปก <b>32px Hi-bit</b> (Tile 32x32 · ตัวละคร 32x64 · ขยาย 2x) — ดู <a href="docs/05-art-controls-ui-spec.md"><code>docs/05</code></a> (ภาพชั่วคราว ไม่ใช่ asset จริง · รายละเอียดสไตล์ทีม UX เคาะที่ <a href="docs/art-direction/index.html">Art Direction Board</a>) · สร้างด้วย <a href="scripts/make-cover.py"><code>scripts/make-cover.py</code></a></sub></p>

> 📖 **อ่านเอกสารแบบ Wiki:** [github.com/eakkaphop-242/harvest-syndicate/wiki](https://github.com/eakkaphop-242/harvest-syndicate/wiki) — สำเนาอ่านง่ายของ `docs/` มีเมนูข้างแยกหมวด (**แก้ที่ repo ผ่าน PR เท่านั้น** แล้วรัน `python3 scripts/sync-wiki.py --push`)

> **เกมปลูกผัก Multiplayer แนว Risk-Reward, Dynamic Economy และ Town Politics**  
> *(ชื่อโปรเจกต์ตั้งต้นชั่วคราว — สามารถเปลี่ยนชื่อภายหลังได้)*

โปรเจกต์นี้ผสมผสานเกมทำฟาร์ม/แปรรูปเข้ากับ **ตลาดที่ราคาผันผวนตามปริมาณผลผลิต**, **ระบบฤดูและเวลา**, **การแย่งชิงและปกป้องผลผลิตแบบเบาๆ (สายขาว vs สายมืด)**, **ภาษี/โรงรับจำนำ/ยึดทรัพย์**, **ของป่า Secret Quest**, และ **การเมืองในเมืองระยะยาว**

---

## Core Pillars (แกนหลักของเกม)

1. **Cozy Farming Meets Dynamic Market:** ปลูกผักตามฤดู แต่วางแผนการผลิตแข่งกับตลาด—ถ้าคนปลูกซ้ำเยอะเกินราคาจะตก ต้องหนีไปแปรรูป ทำอาหาร หรือหาทางระบายอื่น
2. **Wealth Has Upkeep & Risk:** ยิ่งรวย ยิ่งมีค่าดูแลที่ดิน ภาษี และความเสี่ยง—ค้างภาษีต้องจำนำของหรือโดนยึดเข้าลานประมูล
3. **No Handholding, Grind-to-Survive:** ไม่มีระบบอุ้มผู้เล่นใหม่แบบอมตะ ความขยัน เวลา (Time & Stamina Bottleneck) และการอ่านเกมตลาดคือตัวตัดสิน
4. **Fluid White vs Dark Playstyle:** ไม่ล็อกสายอาชีพถาวร ใช้ Status และทักษะจากการกระทำจริง (ปลูกผัก ทำอาหาร เลี้ยงสัตว์ ลอบเร้น/ป้องกัน)
5. **Living Town & Long-Term Drama:** สหกรณ์/แก๊ง สัญญาจ้างระหว่างผู้เล่น ตำแหน่งเมืองตามวาระ วิกฤตประจำปี และ Living Records

---

## สถานะตอนนี้ (ย่อ)

- **ดีไซน์:** กติกาหลัก `Q1–Q12` ปิดแล้ว · ตัวเลขชุดแรกของ Demo เคาะแล้ว (เวลา/ปฏิทิน, พืช + ชื่อ 16 ชนิด, ดาวคุณภาพ, ของเน่า/ตู้เย็น, ชุดเริ่มต้น, กระเป๋า/คลัง, Stamina, ผู้เล่นหายหลายวัน/บิล, ตลาด NPC, ขโมย/หวดไล่ส่วน Demo, รายชื่อ/ผัง/ตารางชีวิต/บทพูด NPC `#108`–`#111` · ค่ามติ 2026-12-11 ที่เคาะแล้วย้ายเข้า `src/shared/balance-config.ts` ครบ: ผ่อนผันหว่าน→รดน้ำ 5 นาที, ตัวคูณความสด, stack ของไม่ใช่ผัก/เครื่องมือ, ค่า K ตลาด NPC, โอกาส 2★/5★ จากทักษะ — issue #121) · ยังรอเคาะ: ตัวเลขสายมืดส่วน MVP, ตัวเลขเควส NPC (`Q14`) → ดูตารางเกตใน [`docs/core/28`](docs/core/28-project-status-and-decision-log.md#2-สถานะดีไซน์--เกตก่อนเริ่มโค้ด)
- **โค้ด:** โครงเริ่มต้น (scaffold) + Action ทำฟาร์มฝั่ง server · กติกาที่ต่อของจริงแล้ว: **พืชโต/เหี่ยวตามฤดู** ([`src/shared/crop-growth.ts`](src/shared/crop-growth.ts), #51) · **เก็บเกี่ยว/ดาว/ราคาขาย** ([`src/shared/crop-harvest.ts`](src/shared/crop-harvest.ts), #52) · **Stamina ฟื้น lazy + หักค่าแรง + ประวัติการใช้** ([`src/shared/stamina.ts`](src/shared/stamina.ts), #75) — **กระเป๋า/กอง** ([`src/shared/inventory.ts`](src/shared/inventory.ts), #77) · **ปุ๋ยหมัก** ([`src/shared/fertilizer.ts`](src/shared/fertilizer.ts), #79) · **ผักเสียหลังเก็บ** ([`src/shared/spoilage.ts`](src/shared/spoilage.ts), #53) · **ฝาก/ถอน Silo/Barn/ตู้เย็น/Bin** (#202) · เกณฑ์ Stamina ของโจรต่อแล้ว (#132)
- **ผู้เล่นเป้าหมาย:** กลุ่มเพื่อน/office เริ่ม 3–4 คน เพดานไม่ถึง 50 คน · ปล่อย 3 ขั้น Demo → MVP → หลัง MVP

## หาเอกสาร (เริ่มที่นี่ — ทั้งคนและ AI)

| อยากรู้ | ไปที่ |
| :--- | :--- |
| **กฎกลางของทีมและ AI (อ่านก่อนทำงานทุกครั้ง)** | [`AGENTS.md`](AGENTS.md) |
| สารบัญเอกสารทั้งหมด + โครงสร้าง repo | [`docs/README.md`](docs/README.md) |
| สถานะโปรเจกต์ เกตก่อนเริ่มโค้ด สถานะ Open Questions Milestone และประวัติประกาศมติ | [`docs/core/28-project-status-and-decision-log.md`](docs/core/28-project-status-and-decision-log.md) |
| ตัวเลข/กติกาที่เคาะแล้ว (ฉบับเต็ม) | [`docs/core/14-time-and-core-decisions.md`](docs/core/14-time-and-core-decisions.md) ข้อ 1.1 · ค่าในโค้ด [`src/shared/balance-config.ts`](src/shared/balance-config.ts) |
| Stamina (ฟื้น lazy, ค่าแรง, ประวัติการใช้) | กติกา [`docs/game-design/16`](docs/game-design/16-character-actions-and-crafting.md) ข้อ 1.0 · โค้ด [`src/shared/stamina.ts`](src/shared/stamina.ts) · ประวัติ [`src/server/db/stamina.ts`](src/server/db/stamina.ts) |
| ฟีเจอร์ทั้งหมด 9 Domain + สถานะ | [`docs/core/00-feature-map.md`](docs/core/00-feature-map.md) |
| คำถามที่ยังเปิด | [`docs/core/01-open-questions.md`](docs/core/01-open-questions.md) |
| ผลกระทบข้ามระบบ | [`docs/core/13-domain-dependency-matrix.md`](docs/core/13-domain-dependency-matrix.md) |
| ข้อเสนอที่รอเคาะ (พร้อมข้อมูลอ้างอิงจากเกมอื่น) | [`docs/proposals/README.md`](docs/proposals/README.md) |
| ต้องสร้างอะไรบ้างต่อเฟส | [`docs/core/21-build-matrix.md`](docs/core/21-build-matrix.md) |
| วิธีส่งงาน (PR) | [`CONTRIBUTING.md`](CONTRIBUTING.md) |

## วิธีเริ่มต้นทำงานร่วมกันในทีม (ทั้งคนและ AI)

1. อ่าน [`AGENTS.md`](AGENTS.md) แล้วดูสถานะล่าสุดที่ [`docs/core/28`](docs/core/28-project-status-and-decision-log.md)
2. ดูแล Domain ไหน ใช้ Skill `domain-structure-analyzer` · จะเคาะหรือแก้ Domain ใด เช็กผลกระทบที่ [`docs/core/13`](docs/core/13-domain-dependency-matrix.md) (Skill `domain-lock-impact`)
3. เสนอฟีเจอร์ใหม่ใช้ Skill `feature-proposal` · **ก่อนขอให้เคาะตัวเลขใดๆ ใช้ Skill `reference-research`** (อ้างอิง ≥3 เกม + ตรวจซ้ำ) แล้วเก็บข้อเสนอใน [`docs/proposals/`](docs/proposals/README.md)
4. **เคาะอะไรแล้ว แก้ใน PR เดียวกัน:** เอกสารระบบนั้น + [`docs/core/14`](docs/core/14-time-and-core-decisions.md) (ตัวเลข) + [`docs/core/28`](docs/core/28-project-status-and-decision-log.md) (สถานะ/เกต/Open Questions) + [`docs/core/00`](docs/core/00-feature-map.md) (ถ้าสถานะฟีเจอร์เปลี่ยน) — **README แก้เฉพาะตอนเพิ่ม/ย้ายเอกสารหลักหรือสรุปย่อด้านบนเปลี่ยน**
5. **ห้าม Push ตรงเข้า `main`:** แยก Branch แล้วเปิด Pull Request · รัน `pnpm typecheck && pnpm verify-docs` ให้ผ่านก่อน

---

## เริ่มรันบนเครื่อง (Local Dev)

```bash
pnpm install               # pnpm 10+ · overrides/allowBuilds อยู่ที่ pnpm-workspace.yaml (pnpm 12 ไม่อ่านฟิลด์ "pnpm" ใน package.json แล้ว)
cp .env.example .env     # DATABASE_URL, PORT
pnpm db:up               # เปิด PostgreSQL ผ่าน Docker (ต้องเปิด Docker/OrbStack ก่อน)
pnpm db:migrate          # (ไม่บังคับ) server รัน migration ให้เองตอนเปิด — แก้ schema แล้วรัน pnpm db:generate ก่อน
pnpm dev                 # server :2567 + client http://localhost:5173 · ไม่ได้เปิด Docker = ใช้ DB ในหน่วยความจำ (ข้อมูลหายเมื่อปิด)
                         # ดูเวลาโลก/อากาศ: http://localhost:2567/api/world
pnpm try:movement        # (อีกหน้าต่าง) ลองเดินแบบ server ตัดสิน: ชนกำแพง, เข้า-ออกบ้าน, กันวาร์ป, หลุดเน็ตแล้วกลับมา
pnpm try:protocol        # (อีกหน้าต่าง) ลองส่งคำสั่งเข้า server จริง ดู ack/คิว/rate limit — ไม่ต้องเปิด DB
pnpm try:ledger          # ลองสมุดบัญชีเงิน (ledger) — ใช้ DB จริงถ้า db:up แล้ว ไม่งั้นใช้ PGlite ในหน่วยความจำ
pnpm try:world           # ลองปฏิทิน/อากาศ/scheduler (จำลองปิด server 2 วัน) — ใช้ DB ในหน่วยความจำเสมอ
pnpm try:jobs            # ลองตัดรอบ Bin + บิล/ยึด + Absence Summary (จำลองออฟไลน์ 4 วัน) — DB ในหน่วยความจำ
pnpm try:ops             # ลองงานดูแล server: /health, log JSON, ปิดแบบนุ่มนวล (SIGTERM), DB ฟังแค่ localhost — เปิด server ให้เอง
pnpm try:auth            # ลองล็อกอิน (dev) / 1 บัญชี = 1 ตัวละคร / เตะแท็บเก่า / ลบตัวละคร — ต้องเปิด pnpm dev ก่อน
pnpm try:starter         # ลองชุดเริ่มต้นตอนสร้างตัวละคร: เครื่องมือไม้/เมล็ดตามฤดู/เงิน/แปลง, แปลงเต็ม, แจกซ้ำ, ลบแล้วสร้างใหม่ — DB ในหน่วยความจำ
pnpm try:theft           # ลองขโมยผักแบบร่าย: เพดาน 25%, บัญชีใหม่, ต้องทำงานผลิตครบ 50 Stamina, แจ้งเตือนเจ้าของ (ไม่บอกชื่อโจร), เดินหนี = ยกเลิก, Absence Summary — DB ในหน่วยความจำ
pnpm try:swat            # ลองหวดไล่โจร: ตัดร่าย, กระเด็น, ช้า, 3 ที = ของหล่น, เจ้าของเก็บคืน — DB ในหน่วยความจำ
pnpm try:farm            # ลอง Action ทำฟาร์ม: พรวน/รด/หว่าน/ปุ๋ย/เก็บเกี่ยว + ระยะ/สิทธิ์แปลง/คูลดาวน์/Stamina — DB ในหน่วยความจำ
pnpm try:growth          # ลองพืชโต: เส้นเวลา รด/ลืมรด, รดครบไหม, เก็บซ้ำ, ข้ามฤดูแล้วเหี่ยว
pnpm try:backpack        # ลองกระเป๋า: รวมกอง/แยกดาว/ล้น, ปลูก-เก็บครบรอบด้วยกติกาจริง, กวาดต้นเหี่ยวได้ผักเน่า
pnpm try:harvest         # ลองเก็บเกี่ยว: โอกาสดาว/จำนวนผล/ราคาขายเทียบมติ + เก็บผ่าน server (ใส่เลขสุ่มต่อท้ายได้) — DB ในหน่วยความจำ
pnpm try:stamina         # ลอง Stamina: ฟื้นตามเวลา, ทำฟาร์มจนหมดแรง, ประวัติ 24 ชม. — DB ในหน่วยความจำ
pnpm typecheck && pnpm verify-docs   # ก่อนเปิด PR
```

> สถานะโค้ดตอนนี้เป็นโครงเริ่มต้น (scaffold) ทดสอบแล้ว: Postgres ขึ้น + migrate ได้ 7 ตาราง (แกนกลาง + Demo), หน้าเกมต่อห้อง `town` ได้ — ยังไม่มีระบบเกมจริง server เปิด DB + migration + เวลาโลก/อากาศ/scheduler ตอนบูต

---

## ลิขสิทธิ์ เครดิต & การขอใช้งาน

- โครงการนี้เป็นงานอาสาของเพื่อนๆ **ทำฟรี ไม่แสวงหากำไร** และ **ไม่ใช่โอเพนซอร์ส** (เงื่อนไขเต็มที่ [`LICENSE`](LICENSE))
- ผู้ที่ Pull Request เข้ามาจะได้เครดิตใน [`CONTRIBUTORS.md`](CONTRIBUTORS.md)
- **ใครที่ไม่ได้ร่วมพัฒนา** และอยากนำโค้ด/เอกสาร/ดีไซน์ไปใช้หรือต่อยอด **ต้องขออนุญาตก่อน** — เปิด Issue เทมเพลต "ขออนุญาตใช้งาน (Permission Request)" แล้วรอเจ้าของตอบ ห้ามใช้เชิงพาณิชย์โดยไม่ได้รับอนุญาตเป็นลายลักษณ์อักษร
