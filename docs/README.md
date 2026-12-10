# สารบัญเอกสาร (Docs Index)

เอกสารแยกโฟลเดอร์ตามประเภท แต่ **เลขหน้าไฟล์ (`00`–`23`) คงเดิม** — เวลาเอกสารอ้าง "ดู `17`" หรือ `docs/12` ให้หาเลขนั้นในตารางนี้
เพิ่มเอกสารใหม่: ใช้เลขถัดไป วางในโฟลเดอร์ที่ตรงประเภท และเพิ่มแถวในตารางนี้ + ผังโครงสร้างใน [`README.md`](../README.md) (ลิงก์ทุกตัวถูกตรวจโดย `verify-docs.py`)

| เลข | ไฟล์ | เรื่อง |
| :--- | :--- | :--- |
| **`core/`** | | **ภาพรวม & การตัดสินใจ — อ่านก่อน** |
| 00 | [`00-feature-map.md`](core/00-feature-map.md) | แตกฟีเจอร์ทั้งหมด Domain A–I พร้อมสถานะ (ต้องตรงกับ README) |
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
| **`proposals/`** | | **ข้อเสนอที่รอเจ้าของงานเคาะ (ไม่ใช่มติ — ห้ามใส่ `balance-config.ts` จนกว่าจะเคาะ)** |
| — | [`proposals/README.md`](proposals/README.md) | สารบัญข้อเสนอ + สถานะ (🟡 รอเคาะ / ✅ เคาะแล้ว / ❌ ไม่เอา) |
| **งานภาพ (ทีม UX ดูแล)** | | |
| 05 | [`05-art-controls-ui-spec.md`](05-art-controls-ui-spec.md) | สเปกภาพ การควบคุม UI |
| — | [`art-direction/index.html`](art-direction/index.html) | Art Direction Board 8 แนวภาพ |
