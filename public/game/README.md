# public/game/ — ไฟล์ที่เกมโหลดจริง (runtime assets)

Vite เสิร์ฟโฟลเดอร์นี้ที่ `/game/...` ทั้งตอน dev และ build (ไม่ปนกับ `assets/` ที่ Vite สร้างเอง)
ไฟล์ต้นฉบับอยู่ที่ [`art/`](../../art/README.md) — ที่นี่ใส่เฉพาะไฟล์ที่ Export แล้ว

| โฟลเดอร์ (สร้างเมื่อเริ่มใช้) | ใส่อะไร | เฟส |
| :--- | :--- | :--- |
| `sprites/` | Texture Atlas `.png` + `.json` จาก Aseprite (ตัวละคร พืช ไอเทม) | M1 |
| `tilesets/` | tileset `.png` + `.tsj` ที่ Tiled ใช้ | M1 |
| `maps/` | แมป Tiled `.tmj` — server อ่านเลเยอร์ `Collision`/`Zones` จากไฟล์เดียวกัน | M1 |
| `audio/` | เพลง/เสียง `.ogg` | M2+ |
| `fonts/` | ฟอนต์ pixel (ถ้าใช้) — UI ภาษาไทยใช้ฟอนต์ปกติผ่าน DOM overlay | M1 |

## กติกาแมป Tiled (`maps/`)
- tile `32×32 px` (32px Hi-bit); ตั้งชื่อไฟล์ `farm-district-01.tmj`, `town-hub.tmj`, `interior-<อาคาร>-<ระดับ>.tmj` (เช่น `interior-house-t1.tmj`, `interior-coop-t1.tmj`)
- เลเยอร์ตาม [`docs/tech/12`](../../docs/tech/12-tech-stack-and-art-pipeline.md): `Ground`, `Water`, `Paths`, `Collision`, `YSortObjects`, `LightSources`, `Zones`
- **อาคารแต่ละหลังเป็นแมปแยก** (แบบ Stardew) — ประตูเป็น object ใน `Zones`: `type = door`, properties `targetMap`, `targetSpawn`; จุดเกิดเป็น object `type = spawn`, `name = <ชื่อจุด>`
- ภายในบ้านผู้เล่นเป็นเขตปลอดขโมย (`docs/game-design/15`) — ใส่ property `safeZone = true` ที่แมปภายในบ้าน
- การแบ่ง/ขยาย Farm District เคาะแล้วใน `Q3` (ดู `docs/game-design/15`) — เริ่มจาก `farm-district-01` แมปเดียว แล้วค่อยเพิ่มตามจำนวนผู้เล่น
