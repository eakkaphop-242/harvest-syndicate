# public/game/ — ไฟล์ที่เกมโหลดจริง (runtime assets)

Vite เสิร์ฟโฟลเดอร์นี้ที่ `/game/...` ทั้งตอน dev และ build (ไม่ปนกับ `assets/` ที่ Vite สร้างเอง)
ไฟล์ต้นฉบับอยู่ที่ [`art/`](../../art/README.md) — ที่นี่ใส่เฉพาะไฟล์ที่ Export แล้ว

| โฟลเดอร์ (สร้างเมื่อเริ่มใช้) | ใส่อะไร | เฟส |
| :--- | :--- | :--- |
| `sprites/` | แผ่นเรียงเฟรม `.png` (ตัวละคร พืช ไอเทม) · ผัก: `sprites/crops/<ชื่อ>-stages.png` (ระยะโต) + `<ชื่อ>-icons.png` (ผลผลิต + ซองเมล็ด) จาก `pnpm pixelize` · ป้ายวางทับไอคอน: `sprites/ui/quality-stars.png` (4 ช่อง: 2★ 3★ 4★ 5★ · 1★ ไม่มีป้าย) + `spoil-warning.png` จาก `pnpm badges` · อาคาร: `sprites/buildings/<ชื่อ>.png` **4 ช่อง** = ปกติ / หิมะ / กลางคืน / กลางคืน+หิมะ · ของบนแมพ: `sprites/nature/<ชื่อ>.png` (แถวฤดู × จำนวนแบบ + แบบ) จาก `pnpm art:sweep` · ชื่อไฟล์ตัวพิมพ์เล็กคั่นด้วย `-` เช่น `green-onion` | M1 |
| `tiles/` | `ground.png` + `ground.tsj` — พื้นทั้งหมด (รวมตลิ่งแม่น้ำ + น้ำตก `waterfall-top/body/foam` วางเป็นคอลัมน์ ปาก → สาย ×n → ฟอง + หน้าผา `cliff-*` / กำแพงหิน `wall-*` / บันได `stairs-*` + คลองขอบหิน `canal-*`) สร้างด้วย `pnpm tiles` จาก `art/ground.json` (ห้ามแก้ภาพมือ ให้แก้สีแล้วรันใหม่) · ใน Tiled: เพิ่ม tileset `ground.tsj` → แท็บ Terrain "ground" → ระบายพื้นได้เลย ขอบต่อให้อัตโนมัติ · คู่ที่ต่อกันได้: หญ้า–ดิน, หญ้า–ทางเดิน, หญ้า–ทราย, ทราย–น้ำตื้น, น้ำตื้น–ทะเล (คู่อื่นให้มีพื้นคั่น) · ดินพรวน/ดินใส่ปุ๋ย (`tilled`, `tilled-wet`, `tilled-fertilized`, `tilled-wet-fertilized`) วางเลเยอร์ทับ · **หน้าผา/กำแพง/บันได วางเลเยอร์ทับพื้น** (มีส่วนโปร่ง): แถว `top` → `body` ×n → `base` ปลายซ้าย/ขวาใช้ `l`/`r` · ขอบลานบนด้านอื่นใช้ `edge-*` (`inw`/`ine` = มุมเว้า) · **คลองในเมือง** แท็บ Terrain "canal" ระบายบนเลเยอร์ทับพื้น (ฝั่งบกโปร่ง ใช้กับพื้นอะไรก็ได้ ขอบหินกับเงาบนน้ำมาให้เอง) | ทดลอง |
| `tilesets/` | tileset `.png` + `.tsj` ที่ Tiled ใช้ | M1 |
| `maps/` | แมป Tiled `.tmj` — server อ่านเลเยอร์ `Collision`/`Zones` จากไฟล์เดียวกัน | M1 |
| `audio/` | เพลง/เสียง `.ogg` | M2+ |
| `fonts/` | ฟอนต์ pixel (ถ้าใช้) — UI ภาษาไทยใช้ฟอนต์ปกติผ่าน DOM overlay | M1 |

## กติกาแมป Tiled (`maps/`)
- tile `32×32 px` (32px Hi-bit); ตั้งชื่อไฟล์ `farm-district-01.tmj`, `town-hub.tmj`, `interior-<อาคาร>-<ระดับ>.tmj` (เช่น `interior-house-t1.tmj`, `interior-coop-t1.tmj`)
- เลเยอร์ตาม [`docs/tech/12`](../../docs/tech/12-tech-stack-and-art-pipeline.md): `Ground`, `Water`, `Paths`, `Collision`, `YSortObjects`, `LightSources`, `Zones`
- **อาคารแต่ละหลังเป็นแมปแยก** (แบบ Stardew) — ประตูเป็น object ใน `Zones`: `type = door`, properties `targetMap`, `targetSpawn`; จุดเกิดเป็น object `type = spawn`, `name = <ชื่อจุด>`
- **แปลงฟาร์ม** เป็นสี่เหลี่ยม object `type = plot`, `name = <เลขแปลง>` ใน `Zones` ครอบช่องที่พรวนได้ (นับจากกึ่งกลางช่อง · ช่องที่ทับ `Collision` พรวนไม่ได้) — ชื่อแปลงห้ามซ้ำในแมปเดียว · เจ้าของแปลงเก็บใน DB (`farm_plots`)
- **ที่เก็บของ** เป็นสี่เหลี่ยม object `type = store`, `name = silo|barn|fridge|shippingBin` ใน `Zones` (ตัวอย่าง `maps/dev-sandbox.tmj`) · property `plot = <เลขแปลง>` = ใช้ได้เฉพาะเจ้าของแปลง (`farm-lane-1` มีครบทั้ง 8 ผืน · ภาพอยู่ในเลเยอร์ `Props` ชื่อ `silo`/`storage-barn`/`shipping-bin` = ไฟล์ใน `sprites/buildings/`) · ไม่ใส่ (ตู้เย็นในบ้าน) = แต่ละคนเห็นของตัวเอง · ตัวการชนวาดแยกใน `Collision`
- **ชั้นสูง-ต่ำ / สะพานเดินลอดใต้** (ตัวอย่าง `maps/dev-bridge.tmj`): `Collision` = ชั้น 0 (พื้นล่าง/ใต้สะพาน) · `Collision@1` = ชั้น 1 (ลานบน/บนสะพาน — ระบายทึบทุกช่องที่ยืนไม่ได้ในชั้นนี้ รวมขอบสะพาน) · หัว-ท้ายบันไดวาง object `type = level` ใน `Zones` เป็นคู่: ตีนบันได `level = 0`, หัวบันได `level = 1` (กว้าง ≥ 1 ช่อง **ห้ามคลุมตัวสะพาน** เพราะคนในโซนนี้เอื้อมถึงทั้งสองชั้น) · `spawn`/`plot` ในชั้น 1 ใส่ property `level = 1` · `door` ไม่ใส่ = เข้าได้จากทุกชั้น
- **เมืองเป็นชิ้น ถอดเข้าออกได้** (ตัวอย่าง `maps/dev-town.world` · `pnpm try:town`):
  - แต่ละย่านเป็น `.tmj` แยก วางต่อกันในไฟล์ `.world` ของ Tiled (View → World) · เพิ่ม/ถอด/สลับย่าน = แก้ไฟล์ `.world` ไฟล์เดียว
  - **ช่องต่อ** = object `type = edge` ใน `Zones` มีชื่อ (เช่น `N1`) ยาว **4 ช่องพอดี** ชิดขอบแมป ไม่อยู่มุม · สองชิ้นต้องตรงกันในพิกัดโลก ไม่ตรง = server ไม่ขึ้นและบอกจุดผิด · ยังไม่มีชิ้นมาต่อ = ทางปิด
  - **ล็อตอาคาร** = object `type = lot` มีชื่อ (เช่น `shop-1`) ตรง grid · **ไม่วาดอาคารลงแมป** · อาคารไหนอยู่ล็อตไหนใส่ใน `maps/buildings.json` (อาคารวางชิดล่าง กลางล็อต เว้นหน้าประตูให้โล่ง)
  - **แมปห้องของอาคารในล็อต** มี spawn ชื่อ `entry` และประตูออกใส่ `targetMap = @outside` (`targetSpawn` ใส่ `-`) → ย้ายอาคารแล้วประตูพาออกถูกที่เอง · 1 ห้องต่อ 1 อาคาร
  - ช่องต่อที่เรียงติดกันไปชิ้นเดียวกัน = ทางกว้างทางเดียว เดินคร่อมรอยต่อได้
  - ไฟล์ขึ้นต้น `dev-` โหลดเฉพาะเครื่อง dev
- **ช่องชุดเมือง** (ต่อท้าย tileset เลข 347 ขึ้นไป): สะพานหิน `bridge-deck-n/m/s` + `bridge-pier` / `bridge-arch-l/m/r` · บันไดข้าง `sidestairs-east/west-1/2-n/m/s/f` (ชื่อทิศ = ทิศที่เดินขึ้น) · ท่าเรือไม้ `jetty-*` · เสาไฟ `lamp-top/base` (วาง `lamp-top` ในเลเยอร์ `Above`) · น้ำตกคลอง `canalfall-*` · ลานปูอิฐขอบโค้ง `plaza-<มุม>` · ขอบท่าหินติดทะเล `quay-<มุม>` (เลเยอร์ทับพื้น) · กองหิมะ `snow-<มุม>` (มุม 1 = มีหิมะ) วางในเลเยอร์ **`Snow`** ที่มี property `season = winter` — **client ต้องซ่อนเลเยอร์นี้นอกฤดูหนาว** และห้ามทับแนวเดินหรือหน้าประตู
- **ส่วนของที่ดิน** = object `type = land`, `name = <แปลง>-<ระดับ>`, property `plot` + `tier` (1–6 · ห้ามใช้ `level` เพราะหมายถึงชั้นสูง-ต่ำ) · ขนาดมาจาก `BALANCE.land` · รั้วล็อกไม่อยู่ในแมพ เพราะเปลี่ยนตามเจ้าของ
- **ร่างแมปเมืองจริง** `town-civic` / `town-plaza` / `town-docks` / `farm-lane-1` (ย่านบ้านผู้เล่น 8 ผืน) / `mountain` / `beach` + `town.world` (แผนที่ + พิกัด: `docs/game-design/29`) + ห้องเปล่า `interior-*` สร้างจาก `pnpm town:draft` (ยังเป็น `devOnly`) — รันซ้ำ = **ทับไฟล์** เริ่มแก้ใน Tiled แล้วห้ามรันอีก
- ภายในบ้านผู้เล่นเป็นเขตปลอดขโมย (`docs/game-design/15`) — ใส่ property `safeZone = true` ที่แมปภายในบ้าน
- การแบ่ง/ขยาย Farm District เคาะแล้วใน `Q3` (ดู `docs/game-design/15`) — เริ่มจาก `farm-district-01` แมปเดียว แล้วค่อยเพิ่มตามจำนวนผู้เล่น

## แมปทดสอบ (dev เท่านั้น)
`maps/dev-bridge.tmj` (สะพาน 2 ชั้น · `pnpm try:levels`) · `maps/dev-sandbox.tmj` + `maps/dev-house.tmj` — แมปเปล่าไว้ลองเดิน/ชน/ประตู (`pnpm try:movement`) และแปลง `1`, `2` ไว้ลองทำฟาร์ม (`pnpm try:farm`) — ตัวละครใหม่ได้แปลงว่างแรกอัตโนมัติ (#78) มีแค่ 2 แปลง คนที่ 3 จะไม่มีแปลง · ไม่ใช่งานภาพจริง · มี property `devOnly = true` → server production ไม่โหลด · แมปจริงตั้งชื่อตามกติกาด้านบนแล้วตั้ง `START_ZONE`
