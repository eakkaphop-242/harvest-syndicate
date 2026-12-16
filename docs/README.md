# สารบัญเอกสาร (Docs Index)

เอกสารแยกโฟลเดอร์ตามประเภท แต่ **เลขหน้าไฟล์ (`00`–`23`) คงเดิม** — เวลาเอกสารอ้าง "ดู `17`" หรือ `docs/12` ให้หาเลขนั้นในตารางนี้
เพิ่มเอกสารใหม่: ใช้เลขถัดไป วางในโฟลเดอร์ที่ตรงประเภท และเพิ่มแถวในตารางนี้ + ผังโครงสร้างด้านล่างของไฟล์นี้ (ลิงก์ทุกตัวถูกตรวจโดย `verify-docs.py`)

| เลข | ไฟล์ | เรื่อง |
| :--- | :--- | :--- |
| **`core/`** | | **ภาพรวม & การตัดสินใจ — อ่านก่อน** |
| 28 | [`28-project-status-and-decision-log.md`](core/28-project-status-and-decision-log.md) | **หน้าสถานะโปรเจกต์:** จำนวนฟีเจอร์, เกตก่อนเริ่มโค้ด, สถานะ Open Questions, Milestone, ประวัติประกาศมติ (ย้ายมาจาก README) |
| 00 | [`00-feature-map.md`](core/00-feature-map.md) | แตกฟีเจอร์ทั้งหมด Domain A–I พร้อมสถานะ (จำนวนต้องตรงกับ `28`) |
| 01 | [`01-open-questions.md`](core/01-open-questions.md) | คำถามที่ทีมต้องเคาะ Q1–Q13 + Impact Guide |
| 13 | [`13-domain-dependency-matrix.md`](core/13-domain-dependency-matrix.md) | ผลกระทบข้ามระบบเวลาเคาะ Domain |
| 14 | [`14-time-and-core-decisions.md`](core/14-time-and-core-decisions.md) | Decision Record: เวลาเซิร์ฟเวอร์, บิล 24 ชม., ขโมยช้า |
| 20 | [`20-design-review-2026-12.md`](core/20-design-review-2026-12.md) | Design Review 2026-12: เกมกลมหรือยัง, จุดเบื่อ, Endgame + 8 ข้อที่ต้องเคาะเพิ่ม |
| 21 | [`21-build-matrix.md`](core/21-build-matrix.md) | Build Matrix: ฟีเจอร์ × 19 สิ่งที่ต้องสร้าง, ของใช้ร่วม, ลำดับสร้าง (Audit M1 + มติ 7 ข้อ) |
| **`game-design/`** | | **สเปกระบบเกม** |
| 03 | [`03-economy-tax-pawn.md`](game-design/03-economy-tax-pawn.md) | เศรษฐกิจ ภาษี จำนำ ยึดทรัพย์ |
| 04 | [`04-risk-social-world.md`](game-design/04-risk-social-world.md) | สายขาว/มืด, สัตว์เลี้ยง, ป่า, สังคมเมือง |
| 06 | [`06-livestock-and-pets.md`](game-design/06-livestock-and-pets.md) | ปศุสัตว์ & สัตว์เลี้ยงคู่ใจ |
| 08 | [`08-fishing-and-foraging.md`](game-design/08-fishing-and-foraging.md) | ตกปลา หาของป่า ร่อนแร่ |
| 09 | [`09-crime-defense-and-jail.md`](game-design/09-crime-defense-and-jail.md) | ขโมย ป้องกัน ไล่ตี ขโมย NPC คุก |
| 10 | [`10-town-shops-and-events.md`](game-design/10-town-shops-and-events.md) | เมือง ร้านค้า ปฏิทิน Event |
| 11 | [`11-endgame-systems.md`](game-design/11-endgame-systems.md) | Endgame: เหมือง ส่งออก พิพิธภัณฑ์ Soft Reset |
| 15 | [`15-storage-backpack-and-map-layout.md`](game-design/15-storage-backpack-and-map-layout.md) | คลัง Backpack Shipping Bin แผนที่ยืดหยุ่น |
| 16 | [`16-character-actions-and-crafting.md`](game-design/16-character-actions-and-crafting.md) | Action ตัวละคร เครื่องมือ ท่าทาง คราฟ |
| 17 | [`17-dynamic-market-and-economy-spec.md`](game-design/17-dynamic-market-and-economy-spec.md) | สูตรตลาดผันผวน Bulk Tax Upkeep ฤดู |
| 18 | [`18-home-and-building-decoration.md`](game-design/18-home-and-building-decoration.md) | ตกแต่งบ้าน/โรงเรือน & ม้า |
| 25 | [`25-npc-daily-requests-and-dialogue.md`](game-design/25-npc-daily-requests-and-dialogue.md) | คำขอ/เควส NPC รายวัน, รายชื่อ NPC ร่าง, การ์ดเควส 100 ใบ & บทพูด (`F10`) |
| 29 | [`29-town-map.md`](game-design/29-town-map.md) | **แผนที่เมือง:** ภาพผังทั้งหมด ชิ้นแมพ + พิกัด ทางเดิน ย่านบ้านผู้เล่น ดอย/น้ำพุร้อน/ชายหาด กระดานหน้าซอย วิธีแก้แมพ |
| **`benchmarks/`** | | **เทียบเกมอ้างอิง** |
| 02 | [`02-hayday-benchmark.md`](benchmarks/02-hayday-benchmark.md) | Hay Day |
| 07 | [`07-stardew-benchmark.md`](benchmarks/07-stardew-benchmark.md) | Stardew Valley 1.6 |
| **`tech/`** | | **สถาปัตยกรรม & เทคนิค** |
| 12 | [`12-tech-stack-and-art-pipeline.md`](tech/12-tech-stack-and-art-pipeline.md) | Tech Stack & Art Asset Pipeline |
| 19 | [`19-tech-foundation.md`](tech/19-tech-foundation.md) | โครง tech กลาง & วิธีเพิ่มโมดูล Domain |
| 26 | [`26-architecture-review-2026-12.md`](tech/26-architecture-review-2026-12.md) | รีวิวสถาปัตยกรรมโดย AI (ไม่ใช่มติ) — มติอยู่ที่ `19` ข้อ 0 |
| **`references/`** | | **ไฟล์อ้างอิง (ไม่ใช่มติ/สเปก)** |
| 22 | [`22-ai-art-prompt-guide.md`](references/22-ai-art-prompt-guide.md) | บรีฟ AI ทำภาพ concept/mood เท่านั้น (ห้ามเป็น asset ในเกม, ห้ามใส่ชื่อเกมอื่นใน prompt) |
| 23 | [`23-gemini-asset-brief-pack.md`](references/23-gemini-asset-brief-pack.md) | กติกาภาพที่ล็อกแล้ว (✅ มติ / 🟡 รอ UX) + ให้ Gemini ช่วยทำบรีฟ + ภาพอ้างอิงทีละชิ้น → ทีมวาดเองทุกชิ้น + checklist ตรวจ (Issue template "Art Asset") |
| 27 | [`27-crop-time-and-price-references.md`](references/27-crop-time-and-price-references.md) | ข้อมูลเวลาโต/ราคา/คุณภาพ/การเน่าของพืชจาก Heartopia, Harvest Moon, Coral Island, Stardew ฯลฯ แปลงเข้าสเกลเรา + ผลการเคาะ (มติอยู่ใน `14` ข้อ 1.1) |
| 30 | [`30-character-creator-and-thai-font.md`](references/30-character-creator-and-thai-font.md) | วิจัยตัวสร้างตัวละครจาก Palia, Sun Haven, Animal Crossing และเปรียบเทียบฟอนต์ไทย |
| 31 | [`31-map-level-design-review.md`](references/31-map-level-design-review.md) | รายงานการประเมินและข้อเสนอแนะการจัดฉาก (Map & Level Design Review) + แผน Polish Pass (`#282`–`#287`) |
| **`proposals/`** | | **ข้อเสนอที่รอเจ้าของงานเคาะ (ไม่ใช่มติ — ห้ามใส่ `balance-config.ts` จนกว่าจะเคาะ)** |
| — | [`proposals/README.md`](proposals/README.md) | สารบัญข้อเสนอ + สถานะ (🟡 รอเคาะ / ✅ เคาะแล้ว / ❌ ไม่เอา) |
| — | [`proposals/issue-121-pending-numbers.md`](proposals/issue-121-pending-numbers.md) | ข้อเสนอ 3 ค่าที่ยังไม่เคาะของ #121 ข้อ ก (K ตลาด NPC · โอกาส 2★/5★ · `μ_stale`) พร้อมอ้างอิง ≥3 เกม + ป้ายความน่าเชื่อถือ |
| — | [`proposals/interior-room-matrix.md`](proposals/interior-room-matrix.md) | Room matrix และพร็อพเฉพาะบ้าน/ร้าน พร้อม reference board สำหรับ #210 ก่อนทำแผนที่ `.tmj` ใน #141 |
| — | [`proposals/i1-fish-base-price-proposal.md`](proposals/i1-fish-base-price-proposal.md) | ราคาฐานปลา 16 ชนิดสำหรับ I1/C1 (✅ เจ้าของงานอนุมัติตัวเลือก A แล้ว 2026-12-16) |
| — | [`assets/interior-room-reference-board.svg`](assets/interior-room-reference-board.svg) | Thumbnail board ของบ้านผู้เล่น บ้าน NPC และร้าน/อาคารใน MVP (schematic; ไม่ใช่ tilemap) |
| **งานภาพ (ทีม UX ดูแล)** | | |
| 05 | [`05-art-controls-ui-spec.md`](05-art-controls-ui-spec.md) | สเปกภาพ การควบคุม UI |
| — | [`art-direction/index.html`](art-direction/index.html) | Art Direction Board 8 แนวภาพ |

---

## โครงสร้าง Repository (ย้ายมาจาก README)

```text
harvest-syndicate/
├── .gitignore
├── .gitattributes                  # ตั้งค่า Git LFS สำหรับไฟล์ Binary/Assets
├── AGENTS.md                       # กฎกลางสำหรับ AI ทุกตัวและทีมงาน (Core Guardrails + Impact Rules)
├── CONTRIBUTING.md                 # กติกา PR-Only Workflow (ห้าม Push ตรง main — ต้องเปิด PR เข้ามา Review)
├── LICENSE                         # เงื่อนไข: งานอาสา ไม่แสวงหากำไร ไม่ใช่โอเพนซอร์ส — คนนอกต้องขออนุญาตก่อนใช้
├── CONTRIBUTORS.md                 # เครดิตผู้ร่วมพัฒนา (เพิ่มตอน Merge PR)
├── README.md
├── .agents/skills/                 # Workspace Skills (domain-structure-analyzer, domain-lock-impact, spec-and-feature-sync, balance-and-exploit-check, feature-proposal, reference-research, crop-art, art-issue-brief, pixel-sprite-qa, map-level-qa)
├── docs/                           # ดูสารบัญที่ docs/README.md
│   ├── README.md                   # สารบัญเอกสารทั้งหมด (หาไฟล์จากเลขได้ที่นี่)
│   ├── core/                       # ภาพรวม & การตัดสินใจ: 00 Feature Map, 01 Open Questions, 13 Dependency Matrix, 14 Decision Record, 20 Design Review, 21 Build Matrix, 28 สถานะโปรเจกต์ & ประกาศมติ
│   ├── game-design/                # สเปกระบบเกม: 03, 04, 06, 08, 09, 10, 11, 15, 16, 17, 18, 29
│   ├── benchmarks/                 # เทียบเกมอ้างอิง: 02 Hay Day, 07 Stardew Valley
│   ├── tech/                       # สถาปัตยกรรม: 12 Tech Stack & Art Pipeline, 19 Tech Foundation (+ มติโครงสร้าง), 26 Architecture Review
│   ├── references/                 # ไฟล์อ้างอิง: 22 AI Art Prompt Guide, 23 Gemini Asset Brief Pack, 27 ข้อมูลพืช, 30 วิจัยตัวละครและฟอนต์ไทย, 31 รีวิวจัดฉากแผนที่
│   ├── proposals/                # ข้อเสนอที่รอเจ้าของงานเคาะ (ไม่ใช่มติ) ทำตาม reference-research — สารบัญ + สถานะที่ proposals/README.md
│   ├── assets/                     # ภาพใน README/Wiki: keyart-ai-concept.jpg (AI concept) + cover-concept.svg (แบบร่าง pixel 32px Hi-bit จาก scripts/make-cover.py)
│   ├── 05-art-controls-ui-spec.md  # สเปกภาพ/การควบคุม/UI (ทีม UX ดูแล)
│   └── art-direction/index.html    # Art Direction Board: ตัวอย่างแนวภาพ 8 แบบให้ทีมโหวต (ทีม UX ดูแล)
├── .github/
│   ├── ISSUE_TEMPLATE/
│   │   ├── feature_rfc.md          # เทมเพลตเสนอ/ถกฟีเจอร์ที่ยังไม่จบ
│   │   ├── permission_request.md   # ขออนุญาตใช้งานสำหรับคนที่ไม่ได้ร่วมพัฒนา
│   │   ├── balance_issue.md        # เทมเพลตปรับสมดุลเศรษฐกิจและความเสี่ยง
│   │   ├── idea.md                 # 💡 กล่องไอเดีย: จดไว้ก่อน แล้วคัดเป็นรอบ (MVP / หลัง MVP / ตัด)
│   │   └── art_asset.md            # 1 asset = 1 Issue: บรีฟ Gemini + ref + checklist ตรวจ (ดู docs/references/23)
│   └── pull_request_template.md
├── art/                            # ไฟล์ต้นฉบับงานภาพ .aseprite (Git LFS) — ทีม UX/Art
├── public/game/                    # ไฟล์ที่เกมโหลดจริง: sprites, tilesets, maps (Tiled), audio — เสิร์ฟที่ /game/
├── scripts/                        # สคริปต์ทีม: sync Wiki, สร้างภาพปก, seed, รายงาน Meta รายสัปดาห์ (เพิ่มตามเฟส)
├── src/                            # Single Unified TS App (ไม่ต้องแยก Deploy FE/BE) — แต่ละโฟลเดอร์มี README จองที่ตามเฟส
│   ├── shared/                     # balance-config.ts (ตัวเลขบาลานซ์จุดเดียว), Zod schemas, สูตรเศรษฐกิจ
│   ├── server/                     # core/ (config, module, registry) + modules/<domain>/ (ชื่อโมดูลจองตามเฟสใน modules/README.md) + rooms/ + db/schema/
│   └── client/                     # Vite + Phaser 3 + Preact — scenes/ net/ ui/ systems/ (สร้างตอนเริ่ม M1)
├── package.json                    # โปรเจกต์เดียว รัน dev/build จบในที่เดียว (pnpm)
├── docker-compose.yml              # PostgreSQL 16 สำหรับ dev (ไม่มี Redis)
├── drizzle/                        # ไฟล์ migration ของ DB (สร้างด้วย pnpm db:generate)
├── drizzle.config.ts / vite.config.ts / tsconfig*.json / .env.example
```
