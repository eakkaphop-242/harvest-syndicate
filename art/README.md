# art/ — ไฟล์ต้นฉบับงานภาพ (ทีม UX/Art ดูแล)

เก็บ **ไฟล์ต้นฉบับที่แก้ไขได้** เท่านั้น (เช่น `.pxo` ของ Pixelorama, `.ase`) — ไฟล์ที่เกมโหลดจริงให้ Export ไป [`public/game/`](../public/game/README.md)
ไฟล์ในโฟลเดอร์นี้และ `public/game/` เก็บใน **git ปกติ ไม่ผ่าน LFS** (LFS ติด billing — มติ 2026-12-11 #88) · ไฟล์ละไม่เกิน 500 KB

**ผัก/ไอคอน (ภาพนิ่ง):** ทางหลัก — น้องแนบรูปจาก Gemini ในคอมเมนต์ issue ผัก แล้วเจ้าของงานรัน `pnpm art:sweep` · ทางสำรอง — `pnpm art:prompt ต้นหอม` → วาง prompt ใน Gemini → โหลดรูปไว้ที่ `inbox/` (ไม่เข้า git) → บอก AI ให้ทำต่อ (skill [`crop-art`](../.agents/skills/crop-art/SKILL.md) รัน `pnpm art`, ดูภาพ, เปิด PR) · ขนาดผักแต่ละชนิดอยู่ใน [`crops.json`](crops.json) · **งานกลุ่ม** (เฟอร์นิเจอร์, ของบนแมพ — 1 issue ต่อกลุ่ม หลายแบบ + 4 ฤดู) อยู่ใน [`sets.json`](sets.json) ใช้ `pnpm art:prompt <กลุ่ม>` / `pnpm art:sweep <กลุ่ม>` · `palette.hex` (palette ทีม UX — ใส่เมื่อล็อกแล้ว) · ขั้นตอนเต็มใน [`docs/references/22`](../docs/references/22-ai-art-prompt-guide.md) ข้อ 5

**พื้น (หญ้า ดิน ทางเดิน ทราย น้ำ ทะเล ดินพรวน):** ไม่ใช้ AI — แก้สีใน [`ground.json`](ground.json) แล้วรัน `pnpm tiles` (ดู [`scripts/README.md`](../scripts/README.md)) · รายการภาพทั้งหมดที่เกมต้องมี: [`docs/proposals/art-asset-inventory.md`](../docs/proposals/art-asset-inventory.md)

**ป้ายดาว + ป้ายใกล้เน่า:** ไม่ใช้ AI — แก้สีใน [`badges.json`](badges.json) แล้วรัน `pnpm badges`

| โฟลเดอร์ (สร้างเมื่อเริ่มใช้) | ใส่อะไร | เฟส |
| :--- | :--- | :--- |
| `source/characters/` | ตัวละคร, ชุดแต่งตัว (paper-doll layer), สัตว์ | M1 |
| `source/tiles/` | tileset พื้น ทาง น้ำ รั้ว แยกตามฤดู | M1 |
| `source/buildings/` | อาคารภายนอก (บ้าน เล้า คอก ร้าน) | M1 |
| `source/interiors/` | ผนัง/พื้น/เฟอร์นิเจอร์ภายในอาคาร | M1–M4 |
| `source/items/` | ไอคอนพืช ผลผลิต เครื่องมือ | M1 |
| `source/ui/` | กรอบ 9-slice, ไอคอน HUD | M1 |

- ขนาดอ้างอิง: tile `32×32 px`, ตัวละคร `32×64 px` ใน canvas `64×64 px` (32px Hi-bit — มติ 2026-12-10) (สเปกใน [`docs/05`](../docs/05-art-controls-ui-spec.md), [`docs/tech/12`](../docs/tech/12-tech-stack-and-art-pipeline.md))
- ห้ามใส่งานที่คัดลอกจากเกมอื่น (รวมถึง Stardew) — ดู [`LICENSE`](../LICENSE)
