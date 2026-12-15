---
name: art-issue-brief
description: Standard template, label taxonomy, and Gemini AI prompt rules for creating or updating `[Art]` GitHub issues in Harvest Syndicate. Use whenever opening a new art asset issue (world props, buildings, interiors, NPCs, player layers, fish, or crops).
---

# Art Issue Brief Standard (`[Art]` GitHub Issues)

Every `[Art]` issue in Harvest Syndicate MUST be self-contained so a teammate using only a browser + Gemini (or pixel-art editor) can pick it up, generate/draw the asset, and post it in a comment for review & `art:sweep` / extraction.

## 1. Required Labels
Always apply **`หมวด D: Art/UX`**, **`help wanted`**, AND **exactly one** sub-category label:
- `art:world` — ฉากภายนอก: อาคาร, ต้นไม้/ธรรมชาติ, พร็อพเมือง/ฟาร์ม, ยานพาหนะ (เรือ)
- `art:interior` — ภายในอาคาร: พื้น/ผนัง tileset, เฟอร์นิเจอร์/พร็อพในห้อง, แมพห้อง `interior-*.tmj`
- `art:player` — ตัวละครผู้เล่น: base body, ชุด, ผม, หมวก/แว่น, ท่าทาง/แอนิเมชัน
- `art:npc` — ตัวละคร NPC: portrait 4 อารมณ์, sprite เดิน 4 ทิศ, ดีไซน์

## 2. Mandatory Issue Body Sections
Every `[Art]` issue body MUST include all 6 sections below:

1. **ชิ้นงาน & โฟลเดอร์ปลายทาง** — ชื่อชิ้นงาน, ใช้ในแมพ/ฟีเจอร์ไหน, ไฟล์ปลายทางใน `public/game/sprites/...` หรือ `public/game/tiles/...`
2. **สเปกภาพ (ขนาด / เฟรม / แถว) — ยึดสัดส่วนตาม `docs/references/23-world-scale-bible.md`** — ตารางระบุ `frameWidth × frameHeight` ที่สอดคล้องกับตัวละคร `32×64 px` (เช่น เสาไฟต้อง `32×96 px`, ประตูบ้านสูง `48–56 px`, ม้านั่ง `64×32 px`), จำนวนเฟรม (เช่น 4 ฤดู หรือ 4 ทิศ), มุมกล้อง `3/4 top-down` (ไม่ใช่ isometric), ขอบ 1px hard-edge, binary alpha (ไม่มี anti-aliasing)
3. **ภาพแม่แบบ (Anchor)** — ลิงก์ตรงไปยังไฟล์จริงใน repo บน `main` (เช่น `public/game/sprites/buildings/food-stall.png`) เพื่อให้แนบเข้า Gemini คุมโทนสี/มุมกล้อง/ความหนาเส้นให้ตรงชุดเดิม
4. **Prompt พร้อมก๊อป (Gemini)** — โค้ดบล็อกแยกต่อชิ้นงาน:
   - ใช้คีย์เวิร์ดหลักจาก `docs/references/22-ai-art-prompt-guide.md`: `hi-bit pixel art, 3/4 top-down 2D RPG view, cozy farming sim, crisp pixels, no anti-aliasing, limited retro color palette, dark pixel outlines`
   - สั่งพื้นหลังเรียบสีเดียว **`flat solid #FF00FF magenta background`** (ใช้ `#00FFFF cyan` แทนเฉพาะชิ้นที่ตัววัตถุเป็นสีชมพู/ม่วง) ไม่มีเงาพื้น ไม่มีตัวหนังสือ
   - **ห้ามใส่ชื่อเกม / ศิลปิน / แบรนด์อื่นใน prompt เด็ดขาด** (กติกา `docs/references/22` ข้อ 3)
   - แนบ **Negative Prompt** มาตรฐานทุกครั้ง
5. **วิธีส่งงาน** — บอกชัดเจนให้แนบภาพในคอมเมนต์ของ issue พร้อมระบุชื่อชิ้นงานหน้าแต่ละรูป (เพื่อกวาดและใส่เครดิต `Co-authored-by` + `CONTRIBUTORS.md`)
6. **Checklist ตรวจรับ** — ขนาดช่องตรง grid, พื้นหลังโปร่งใส (ไม่มี magenta/semi-alpha), ตรวจเข้าชุดกับฉากจริง, ผ่าน `pnpm check` & `pnpm build`, ใส่ชื่อผู้ทำใน `CONTRIBUTORS.md`

## 3. Handoff & Review Flow
- เมื่อน้องคอมเมนต์ส่งรูป → AI ดาวน์โหลดมาตรวจตาเปล่า + เช็กขนาด/มุม/โทนสี
- **ไม่ผ่าน:** คอมเมนต์บอกจุดที่ต้องแก้ + ปรับ prompt ใหม่ให้ทันที
- **ผ่าน:** แยก/แปลงลง `public/game/sprites/...` (ห้าม commit รูปดิบ AI), ตรวจภาพประกอบบนฉากจริง, เพิ่มเทสต์, ใส่เครดิตใน `CONTRIBUTORS.md`, และเปิด PR `Closes #<issue>`
