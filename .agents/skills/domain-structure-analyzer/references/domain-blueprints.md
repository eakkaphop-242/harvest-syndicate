# Domain Architecture Blueprints (`A–I`)

เอกสารอ้างอิงสำหรับ Skill `domain-structure-analyzer`: สรุปโครงสร้าง ขอบเขต Ownership และจุดที่ยังต้องเคาะของทั้ง **9 Domains (59 ระบบย่อย)** ใน *Harvest Syndicate* *(ตัด `A4` Safe Hibernation ออกแล้ว · รวม `C9`, `E5`, `F10`)*

---

## Domain A: Core World, Time & Seasons *(4 ระบบ: `A1, A2, A3, A5` — ตัด `A4` ออกแล้ว)*
- **เอกสารหลัก:** `docs/core/14-time-and-core-decisions.md`, `docs/game-design/11-endgame-systems.md`, `docs/game-design/17-dynamic-market-and-economy-spec.md`
- **สถานะปัจจุบัน (มติเจ้าของงาน รอทีมรีวิว/ยืนยัน):** `A1` (`ชัดระดับแนวคิด`: Persistent 24/7, ล็อก `1 วัน = 30 นาทีจริง` = กลางวัน 20 + กลางคืน 10, ปฏิทิน 12 เดือน, No Menu-Pause, บิล 24 ชม.), `A2` (`ชัดระดับแนวคิด`: 4 ฤดู, `1 ฤดู = 144 วันเกม / 72 ชม.จริง`, อากาศ 1 แบบ/วันจริง `#60`, ผ่อนผันพืชเปลี่ยนฤดู `24 ชม.จริง` `#59`, ฤดูหนาวปลูกเฉพาะพืชเมืองหนาวกำไรต่ำ, ฝนรดน้ำฟรี + ฝน/พายุลดระยะตรวจจับตำรวจและหมา + กระตุ้นโอกาสป่วย/หิวเร็วขึ้น `E5`), `A3` (`ชัดระดับแนวคิด`: วิกฤตทุก 4 ฤดู/12 วันจริง ภารกิจร่วมเมือง + ภัยลงฟาร์มรายคน เตือน `12 ชม.` + รับมือ `12 ชม.`, พลาดเสียหายผลผลิต+สิ่งปลูกสร้างชำรุดต้องซ่อม), `A5` (`ชัดระดับแนวคิด`: Soft Reset ทุก `36 วันจริง`/3 ปีเกม — **ติดตัว:** ผักบนแปลง, เครื่องมือ `Copper+` สึก/ซ่อม (ไม้คราฟ/พังได้ `#31`), สูตรคราฟหายากบางส่วน, สัตว์คู่ใจ, ม้า+อาน, แฟชั่น/ของแต่งบ้าน, ชื่อ Museum/Chronicle, ความสนิท NPC `F10`; **รีเซ็ต:** เลเวลทักษะ (มี Catch-up XP), กิ่งพันธุ์เทพ, ปศุสัตว์/โรงเรือน, เควสต์ลับ, Town Era, ชุดกันอากาศพื้นฐาน+หายป่วยปกติ, เงินส่วนเกินแปลงแต้มเกียรติยศแลก Cosmetic/ฉายาเท่านั้น — `Q8` ปิดแล้ว) | **ตัดออก:** `A4` (Safe Hibernation)
- **Ownership:**
  - `src/shared/`: `WorldClock` (`30m/day`), `SeasonEnum`, `WeatherState`, `CalamityConfig`, `CharterCycleConfig` (`36d`)
  - `src/server/`: In-Memory World Clock Daemon, Seasonal Transition & Grace-Period Job, Annual Calamity Coordinator, Soft Reset Migration Script
  - `src/client/`: Day/Night Tint Shader, Weather Particles (ฝน/หิมะ/พายุ), กล่องเวลา/ฤดูมุมขวาบน, Calamity Alert HUD
  - `Art`: 4-Season Tile Palettes, Weather Overlays, Damaged Building States
- **จุดที่เปิดไว้จูนตอนเทส:** `%` ลดระยะตรวจจับตำรวจ/หมาตอนฝน/พายุ (`A2`), `%` เพดานเสียหายและสูตรค่าซ่อมวิกฤตประจำปี (`A3`), รายการสูตรคราฟหายากที่ติดตัวและอัตราแปลงแต้มเกียรติยศ (`A5`)

---

## Domain B: Farming, Crafting & Land *(7 ระบบ: `B1–B7`)*
- **เอกสารหลัก:** `docs/benchmarks/02-hayday-benchmark.md`, `docs/game-design/15-storage-backpack-and-map-layout.md`, `docs/game-design/16-character-actions-and-crafting.md`
- **สถานะปัจจุบัน (ครบทุกตัว `ชัดระดับแนวคิด` · มติเจ้าของงาน รอทีมรีวิว/ยืนยัน):** `B1` (ไม่รดน้ำแค่หยุดโตไม่เหี่ยวตาย, คุณภาพ 3 ขั้น ปกติ/เงิน/ทอง), `B2` (ไม้ยืนต้นอายุขัยจำกัดรอบแล้วเหี่ยวต้องโค่นด้วยขวาน/เลื่อย), `B3` (พันธุกรรม 6 ช่องยีนแบบ Rust `G/Y/H` + ยีนเสีย `W/X` ข่มแรงกว่า, ผสมข้ามพันธุ์ข้างเคียง, ตัดกิ่งโคลนปลูกซ้ำได้, รีเซ็ตทุก `36 วันจริง` + โจรแอบตัดกิ่งได้), `B4` (Silo/Barn สด-เน่า ขโมยไม่ได้ + Backpack + Shipping Bin ตัดรอบ `6 ชม.` และแยกไม่นับรวมเพดาน `25%`), `B5` (มีค่าความหิว Hunger บังคับกินตาม **กติกาสรีระ 2 ข้อ**: ทำงานหนัก/หนาวเปียก→หิวเร็วขึ้น, อาหารปรุงสุกอิ่มนานกว่าสด + เครื่องแปรรูปเวลาจริงต่อแม้ออฟไลน์ตั้งคิวจำกัดช่อง — `Q5`/`Q11` ปิดแล้ว), `B6` (แผนที่ 3 ชั้น, แปลงเริ่มต้นเสี่ยงต่ำขยายเกินพื้นฐานไม่ได้, **มีแปลงขยายขั้นกลางซื้อตรงได้ไม่ต้องประมูลแข่งคนรวย**, ไม่ออนไลน์ `14 วันจริง` ย้าย Archive — `Q3`/Design Review #5 ปิดแล้ว), `B7` (ปลดสูตรตามทักษะ + ซื้อพิมพ์เขียว, สปริงเกอร์เติมน้ำ/Upkeep 24 ชม. `Q9` ปิดแล้ว, **เครื่องมือไม้คราฟเอง/พังได้ + ของทุกชิ้นมีที่ใช้/ทิ้งได้ `#31`**, Copper+ ร้านช่างติดตัวแต่สึก/ซ่อม, เครื่องมือชาร์จ `1x3`/`3x3` กิน Stamina เกือบเท่าทำทีละช่อง, คราฟชุดกันอากาศรุ่นดีกว่าขายใน `C2` ได้)
- **Ownership:**
  - `src/shared/`: Crop Growth, 3-Tier Quality & Freshness Formulas, Rust 6-Slot Genetics Engine (`G/Y/H/W/X`), Hunger & Processing Queue Rules, Silo/Barn/Backpack Schemas, Crafting/Cooking Recipes
  - `src/server/`: PostgreSQL Plot/Tile & Genetics States, Shipping Bin Staggered Cutoff Worker (`6h`), Processing Real-Time Queue Worker, District Plot Allocator & 14-Day Archive Job
  - `src/client/`: Tile Grid Hitbox, Plant Growth & Genetics 6-Slot Tooltip UI, Hunger Bar HUD, Silo/Barn/Backpack UI, Workbench & Cooking UI
  - `Art`: Crop 4–5 Growth Stages + Withered/Stale State, Fruit Trees + Dead Stumps, Genetics Icons, Craftable Objects (`32x32`–`64x64 px`)
- **จุดที่เปิดไว้จูนตอนเทส:** ตัวคูณราคาเกรดคุณภาพ (`B1`), จำนวนรอบเก็บเกี่ยวไม้ยืนต้น (`B2`), เวลาร่ายตัดกิ่งโคลน (`B3`), อัตราความหิว/กติกาตอนออฟไลน์และช่องคิวเครื่องแปรรูป (`B5`)

---

## Domain C: Dynamic Economy, Shops, Tax & Export *(9 ระบบ: `C1–C9`)*
- **เอกสารหลัก:** `docs/game-design/03-economy-tax-pawn.md`, `docs/game-design/10-town-shops-and-events.md`, `docs/game-design/11-endgame-systems.md`, `docs/game-design/17-dynamic-market-and-economy-spec.md`
- **สถานะปัจจุบัน (`C1–C8` `ชัดระดับแนวคิด` · `C9` `เสนอเพิ่ม` · `Q4` ปิดครบ 100% · มติเจ้าของงาน รอทีมรีวิว/ยืนยัน):** `C1` (Hybrid Integral Slippage, Recovery 24–36 ชม., Demand Quotas, `own_produced_credit` Bulk Tax), `C2` (Price Floor Quota + บอร์ด/แผงเช่าในเมืองมีค่าธรรมเนียม + แผงหน้าฟาร์มแบบ Hay Day ปลอดภาษีพร้อมใบปลิวในเมือง แต่จำกัดช่อง/ผู้ซื้อเดินมาซื้อเอง/โดนขโมยได้และแยกเพดาน `25%`), `C3` (Cold Storage 8%/24 ชม. & Progressive Land Upkeep), `C4` (รอบบิล 24 ชม., NPC ยึดตามยอดค้างรวมถึง **ตัวปศุสัตว์ `H3`** ยกเว้นแปลงเริ่มต้น 1 แปลง/เครื่องมือพื้นฐาน/สัตว์คู่ใจ/แฟชั่น ผู้เล่นเลือกของได้ `-25%` คิด `75%` + ค่าปรับ; ใช้ขั้นตอนเดียวกับหนี้ `C9`; ลานประมูลห้ามเจ้าของเดิม/เพื่อนสหกรณ์ร่วม + เปิดขั้นต่ำ `70–80%` + ค่าธรรมเนียม `10%`), `C5` (จำกัดโควตาป้ายเมืองรายวัน + เก็บของป่า/ตกปลาพื้นฐาน + รับจ้างผู้เล่นอื่นยกเว้นเกณฑ์ `Q4` + อาหารราคาถูกกันหิว), `C6` (ร้าน NPC, **ร้านชุดตามฤดูแยก 1 หลัง + NPC ช่างตัดเสื้อ `E5`**, พ่อค้าเร่ & ตลาดมืด), `C7` (Port Export + คาราวานเปิดปล้น `24/7` เฉพาะส่วนที่ขนไหวสูงสุด `30–50%`), `C8` (Futures เบี้ยวสัญญายึดมัดจำคืนผู้ซื้อ + ติดป้ายเสียเครดิตชั่วคราว; ประกันภัยพิบัติ & คาราวานจ่ายชดเชยไม่เกิน `50–70%` ซื้อและจ่ายเบี้ยล่วงหน้า), `C9` (`เสนอเพิ่ม` · `Q13` ปิดบางส่วน หลัง MVP: ธนาคารเมือง NPC เท่านั้น, หวยเมืองเงินกองกลาง, หุ้นสหกรณ์ — รอเคาะตัวเลข)
- **Ownership:**
  - `src/shared/`: Supply/Demand Integral Curves, Bulk Tax + `own_produced_credit` Rules, Anti-Alt Thresholds (`6h` age + `50` stamina/24h), Upkeep Cost Calculator, Pawn/Seizure (`-25%`) & Auction (`10%` fee) Rules, Insurance & Futures Validators
  - `src/server/`: PostgreSQL ACID Ledger (Wallet, Orders, Roadside Stalls, Pawn Contracts, Seizure, Auction Bids, Futures, Insurance) + Weekly Meta Telemetry, In-Memory Price Cache, 24h Billing Cron
  - `src/client/`: Preact / HTML+CSS UI Overlay สำหรับ Market Board, Roadside Stall & Town Flyer UI, Bulk Tax Preview, Pawn/Seizure/Auction House, Insurance/Futures Modals (ฟอนต์ไทยคมชัด)
- **จุดที่เปิดไว้จูนตอนเทส:** จำนวนช่องและเวลาร่ายขโมยแผงหน้าฟาร์ม (`C2`), อัตราค่าปรับและลำดับยึดอัตโนมัติตอนออฟไลน์ (`C4`), ระยะเวลาติดป้ายเสียเครดิต Futures และอัตราเบี้ยประกัน (`C8`), โควตาป้ายเมืองรายวัน (`C5`)

---

## Domain D: Risk-Reward, Crime, Defense & Jail *(7 ระบบ: `D1–D7`)*
- **เอกสารหลัก:** `docs/game-design/09-crime-defense-and-jail.md`, `docs/game-design/04-risk-social-world.md`, `docs/core/14-time-and-core-decisions.md`
- **สถานะปัจจุบัน (ครบทุกตัว `ชัดระดับแนวคิด` · กติกา `Q2`/`Q4` ปิดระดับกฎ · ตัวเลขรอเคาะผ่าน `reference-research` · มติเจ้าของงาน รอทีมรีวิว/ยืนยัน):** `D1` (ร่ายผัก `20 วิ`, Shipping Bin `45 วิ`, แผงหน้าฟาร์ม/ตัดกิ่ง/ผลผลิตปศุสัตว์ที่ยังไม่เก็บ/ของในลอบดักปลาขโมยได้ แต่ห้ามขโมยตัวสัตว์/ตัวลอบ/โกดัง Silo-Barn; เพดาน `25%`/ฟาร์มเหยื่อ/`24 ชม.จริง` นับรวมทุกไอดี + เกราะ `4–6 ชม.` นับตอนออฟไลน์), `D2` (หมาสัญญาจ้างรัศมี/รั้ว/กับดัก; **เพดานป้องกันรวม `≤65%` ลดหลั่นตามความหายาก 4 ขั้น** ทำงานภายในกรอบเพดาน `25%` — ตัวเลขแต่ละขั้นรอเคาะ), `D3` (Light PvP ตีกันได้ทุกที่ — ป้องกันตัวชอบธรรมในแปลงหรือหลังร่ายขโมยในระยะสั้นไม่ขึ้นค่าหัว; เปิดก่อนในเมือง/หน้าสถานีตำรวจขึ้นค่าหัวและตำรวจไล่จับทันที), `D4` (⏭️ หลัง MVP: ค่าหัว 3 ระดับ เบา/กลาง/หนัก, ไม่ลดเอง, จ่ายเงินล้างค่าหัวหรือติดคุกครบกำหนดล้างหมด — อัตราค่าล้างรอเคาะ; รางวัลหัก `30–50%` + ห้ามเพื่อนสหกรณ์รับ), `D5` (สายขาว/มืดจากการกระทำ), `D6` (⏭️ หลัง MVP: จำกัดเพดานรายได้ขโมย NPC/`24 ชม.` + งัดร้าน/โกดัง NPC กลางคืนได้โดยใช้เวลาร่ายนาน; ของร้อน `60 นาที` นับเฉพาะตอนออนไลน์ต่อล็อต), `D7` (⏭️ หลัง MVP: ตำรวจ Cone of Vision, ไม่จับตอนออฟไลน์, ติดคุกสูงสุดไม่เกิน `15 นาทีจริง` ช่วงขั้นต่ำ/สูตรรอเคาะ ป่วยไม่ทรุดเพิ่ม, งานคุกลดเวลาอย่างเดียว, ประกันตัวแพงขึ้นเมื่อโดนจับซ้ำมีเพดานสูงสุด สารวัตรปรับในกรอบจำกัด, แหกคุก `5 รอบ`/ครั้ง พลาดเพิ่มโทษในเพดาน `15 นาที` สำเร็จค่าหัวเพิ่ม)
- **Ownership:**
  - `src/shared/`: Steal Channeling Config, Damage Cap (`25%`/victim farm) & Defense Cap (`≤65%` tiered by rarity), Post-Raid Shield Rules, Knockback/Slow Combat Constants, Stolen/Hot Tag & Bounty Anti-Alt Rules
  - `src/server/`: Colyseus AI (หมาเฝ้าแปลง, ตำรวจ Cone of Vision & Chase + Weather Penalty), Channeling Validation & Interrupt, Jail Timer & Prison Labor Sync
  - `src/client/`: Stealth Tint/Indicator, Channeling Progress Bar, Raid Toast Alerts, Cone of Vision ไฟฉายตำรวจ
  - `Art`: `Sneak`, `Channel_Interact`, `Hurt_Knockback`, Rope Trap, Guard Dog, Police Officer, Jail Cells
- **จุดที่รอเคาะผ่าน `reference-research` (ห้ามล็อกใน `balance-config.ts` จนกว่าจะเคาะ):** ตัวเลขค่าหัว 3 ระดับ, อัตราค่าล้างค่าหัว, ตัวเลขป้องกันแต่ละขั้นย่อย (เงิน/ทอง/แรร์), เพดานรายได้ขโมย NPC/`24 ชม.`, ค่าประกันตัวฐาน + กรอบเวลา + เพดานตัวคูณสูงสุด, อัตราลดเวลา Prison Labor, ช่วงเวลาขั้นต่ำและสูตรแปลงค่าหัวเป็นเวลาติดคุก (สูงสุด `15 นาที`), ระยะเวลาป้องกันตัวชอบธรรม, นิยามฐานเพดาน `25%`, และเวลาร่ายแผงหน้าฟาร์ม/ตัดกิ่ง/ผลผลิตปศุสัตว์/ลอบดักปลา/งัดร้าน NPC — ดู `docs/09` หัวข้อ 6.2

---

## Domain E: Character Status, Dressing, Health & Forest Quests *(5 ระบบ: `E1–E5`)*
- **เอกสารหลัก:** `docs/game-design/04-risk-social-world.md`, `docs/05-art-controls-ui-spec.md`, `docs/game-design/08-fishing-and-foraging.md`, `docs/game-design/18-home-and-building-decoration.md`
- **สถานะปัจจุบัน (ครบทุกตัว `ชัดระดับแนวคิด` · `Q6`/`Q10`/`Q11` ปิดระดับกฎ · มติเจ้าของงาน รอทีมรีวิว/ยืนยัน):** `E1` (คุมเพดานโบนัสเบาๆ ไม่คูณผลผลิตหลายเท่า ตัวเลขเพดานรอเคาะ, รีเซ็ตทุก `36 วัน` + โบนัส Catch-up XP กลางรอบ), `E2` (แต่งตัว/บ้าน/คฤหาสน์ 32px Modular Sprites ขายในร้านชุดแยก ติดตัวถาวรข้ามยุค), `E3` (⏭️ หลัง MVP: ป่าลึกพลาดหล่นเฉพาะของรอบนั้นและเสบียง ไม่เสียเครื่องมือหลัก/สัตว์คู่ใจ; แลก/ซื้อเบาะแสได้; รีเซ็ตความคืบหน้าทุก `36 วัน` เก็บฉายาและชื่อพิพิธภัณฑ์ถาวร), `E4` (⏭️ หลัง MVP: ตกแต่ง Cosmetic เป็นหลัก + Comfort Item จำกัดเพดานซื้อราคาคงที่จากร้านช่าง; สิทธิ์เยี่ยมบ้าน 3 ระดับ ห้ามหลบตำรวจ; ของหายากติดตัวถาวรทันที), `E5` (⏭️ หลัง M1: กติกาสรีระ 2 ข้อ + Sleep Debt + ป่วย 2 ระดับ หวัด→ไข้ ไม่ตาย/ไม่เสียของ ในคุกไม่ทรุดเพิ่ม; ออฟไลน์นอกบ้านป่วยได้มี UI เตือน เน็ตหลุดนับเหมือนในบ้าน; พักบ้านฟรี/ยาสมุนไพร `I3`/โรงพยาบาลเดินเข้าครั้งแรกๆ ฟรี `BALANCE.antiAlt`; ร้านชุดเดินเข้าแยก 1 หลัง + NPC ใหม่; แยกช่องชุดกันอากาศทับแฟชั่น + คราฟขาย `C2`; ชุดพื้นฐานรีเซ็ต `36 วัน`)
- **Ownership:**
  - `src/shared/`: Skill XP Curves & Catch-up XP, Stamina Reduction Caps (pending numbers), Simplified Body/Illness Rules (`E5`), Home Decoration Comfort Caps, Secret Quest Clue Flags
  - `src/server/`: Player Profile, Lazy Body/Illness State, Cosmetic/Placed-Item Ownership (PG), Expedition Loot & Clue State
  - `src/client/`: Modular Paper-Doll Layer Composer (`64x64 px` + Weather Gear Overlay), Status/Skill Window, Cosmetic Wardrobe, Outdoor Logout Warning Modal, Tailor/Clinic UI
  - `Art`: `64x64 px` Modular Layers (`Body`, `Pants`, `Shirt`, `WeatherGear`, `Hair`, `Hat`, `Tool/Umbrella`), Tailor & Clinic Interiors (2 maps) + 2 NPCs
- **จุดที่รอเคาะผ่าน `reference-research`:** ขนาดหลอด Stamina/Hunger พื้นฐาน, เพดานโบนัสทักษะ & เส้นโค้ง XP & ตัวคูณ Catch-up, เกณฑ์ชั่วโมงง่วง `X`, ตัวคูณหิว/อิ่ม, ค่ารักษาและจำนวนครั้งรักษาฟรี, เพดาน Comfort Item, อัตราส่วนของหล่นในป่าลึก

---

## Domain F: Town Hub, Society, Politics & Events *(10 ระบบ: `F1–F10`)*
- **เอกสารหลัก:** `docs/game-design/10-town-shops-and-events.md`, `docs/game-design/11-endgame-systems.md`, `docs/game-design/04-risk-social-world.md`, `docs/game-design/25-npc-daily-requests-and-dialogue.md`
- **สถานะปัจจุบัน (`F1–F9` `ชัดระดับแนวคิด` · `F10` `เสนอเพิ่ม` · มติเจ้าของงาน รอทีมรีวิว/ยืนยัน):** `F1` (⏭️ หลัง MVP: กลุ่มเล็ก `2–5 คน` ปรับตามสเกล `#30`/`#36` + Escrow สัญญาจ้าง — ตัดปล่อยกู้ไป `C9`/`Q13`), `F2` (⏭️ หลัง MVP: เลือกตั้งผู้เล่น Active มีวาระจำกัดและปรับภาษี/ประกันได้ในกรอบจำกัด — ความยาววาระและ % กรอบปรับรอเคาะ), `F3` (⏭️ หลัง MVP: Town Eras ปลดล็อกท่าเรือ/สะพานป่าร่วมกันทั้งเซิร์ฟ รีเซ็ตทุก `36 วัน`), `F4` (⏭️ หลัง MVP แกนหลัก `Q12`: Living Records & Hall of Fame), `F5` (⏭️ หลัง MVP ลำดับรอง: แข่งสหกรณ์รายฤดู), `F6` (Town Hub + ร้านชุด/โรงพยาบาลเดินเข้า 2 แมปหลัง M1), `F7` (⏭️ หลัง MVP: ปฏิทินเทศกาล 4 ฤดู & World Events), `F8` (⏭️ หลัง MVP: สายลับ/คว่ำบาตรพร้อมกรอบเพดานและระยะเวลา/โหวตถอดถอนกลางวาระ), `F9` (⏭️ หลัง MVP แกนหลักร่วม `F4`: Grand Museum สลักชื่อถาวร & Monuments), `F10` (`เสนอเพิ่ม` · 👥 MVP · `Q14` ปิดบางส่วน: คำขอ/เควส NPC รายวันแบบมีโอกาส การ์ดหลักร้อย ร่าง 100 ใบ + ความสนิทติดตัวข้ามรอบ)
- **Ownership:**
  - `src/shared/`: Contract Escrow Schemas, Town Era Thresholds, Election/Term & Embargo Cap Rules, Event Calendar & Quest Card Definitions
  - `src/server/`: Persistent Town Hub Colyseus Room, Contract Escrow (PG), Town Era Pool, Chronicle Recorder, NPC Quest/Affinity Service (`F10`)
  - `src/client/`: Tiled Map ของ Town Hub (`F6` + Tailor/Clinic Interiors), Notice Board / Guild / Election / Museum / NPC Dialogue UI Overlays
- **จุดที่รอเคาะผ่าน `reference-research`:** ตัวเลขเควส NPC (`Q14`), ความยาววาระและ % กรอบปรับของตำแหน่งเมือง (`F2`), กรอบเพดาน/ระยะเวลาคว่ำบาตร (`F8`), เกณฑ์จำนวนผู้ลงชื่อถอดถอน (`F2`/`F8`)

---

## Domain G: Web 2D Multiplayer Infrastructure, Actions & UX *(4 ระบบ: `G1–G4`)*
- **เอกสารหลัก:** `docs/05-art-controls-ui-spec.md`, `docs/tech/12-tech-stack-and-art-pipeline.md`, `docs/game-design/16-character-actions-and-crafting.md`
- **สถานะปัจจุบัน (ครบทุกตัว `ชัดระดับแนวคิด`):** `G1` (Single Node/Colyseus App + PG, No Redis, No Menu-Pause), `G2` (Phaser 3 32px Hi-bit + Hybrid Thai HUD), `G3` (**ยืนยันธุรกรรม 2 ครั้งลงตั้งแต่ 👥 MVP**; Farm Edit Mode / ค้นหาไอเทม / Scenic Mode ลง ⏭️ หลัง MVP), `G4` (Action/Tool Matrix & Animation States)
- **Ownership:**
  - `src/shared/`: Input Intent Payloads, Validation Helpers, Shared Tile/Map Constants
  - `src/server/`: Embedded Colyseus Room Lifecycle, Zone Teleport/Handshake (Town ↔ Farm District ↔ Wilds), Rate Limiter, Weekly Telemetry Views
  - `src/client/`: Phaser 3 Boot/Scene Pipeline, Camera Pixel-Perfect (`pixelArt: true`), Hotbar/HUD Preact Overlay, Double-Confirm Modal (`G3`), Mobile Fallback Controls
- **สถานะ Blockers:** Scope ของ **Demo / MVP / หลัง MVP (`Q7`, `#30`)** และเงื่อนไขกัน Alt-Account (`Q4`) **ปิดครบแล้ว ✅** — เหลือเคาะตัวเลขฐาน 🧪 Demo (Stamina/Hunger/สายมืดส่วน Demo) ก่อนเริ่มเขียนโค้ดจริง

---

## Domain H: Productive Livestock & Companion Pets *(7 ระบบ: `H1–H7`)*
- **เอกสารหลัก:** `docs/game-design/06-livestock-and-pets.md`, `docs/game-design/17-dynamic-market-and-economy-spec.md`, `docs/game-design/18-home-and-building-decoration.md`
- **สถานะปัจจุบัน (ครบทุกตัว `ชัดระดับแนวคิด` · `Q5`/`Q10` ปิดระดับกฎ · มติเจ้าของงาน รอทีมรีวิว/ยืนยัน):** `H1` (โรงเรือน/ทุ่งหญ้า รีเซ็ตทุก `36 วัน`), `H2` (สูตรอาหารสัตว์ `Fresh 1:1 / Stale 1.35:1` vs NPC `1.15x`, รอบดูแล `12–24 ชม.`), `H3` (โจรขโมยได้เฉพาะผลผลิตที่ยังไม่เก็บ ห้ามขโมยตัวสัตว์; NPC ยึดตัวปศุสัตว์ประมูลได้; ป่วยแล้วไม่รักษามีโอกาสตาย ระยะเวลารอเคาะ **แต่สัตว์ในโรงเรือนที่มีอาหารหรือมีคนดูแล `F1` ไม่ทรุดเกินป่วยขณะออฟไลน์**; รีเซ็ตทุก `36 วัน`), `H4` (สัตว์คู่ใจ หมา/แมว/หนู/นก Cozy/Bond/Cosmetics ติดตัวถาวร), `H5` (Light Utility เฉพาะพันธุ์: หมาเห่าเตือนไม่กัดไม่ทับ `D2`, แมวลดของเน่าเล็กน้อย, หนูเก็บเศษตก, นก Price Alert), `H6` (เปิด 3 ทาง ร้าน/ผสมแรร์ขาย `C2` ผ่าน `Q4`+ค่าธรรมเนียม/เชื่องป่า; จำกัดจำนวนเลี้ยงต่อคน จำนวนสูงสุดรอเคาะ พาเดินทีละ 1 ตัว; ห้ามฆ่า/ขโมย/ยึด → ศูนย์พักพิงจ่ายค่าไถ่), `H7` (⏭️ หลัง MVP: ม้าเริ่มอวด/แต่งอาน + เพิ่มขนของ ห้ามขี่หนีในแปลงคนอื่น/ป่าลึก; ม้า+อานติดตัวข้ามยุค `36 วัน`)
- **Ownership:**
  - `src/shared/`: Animal Types (Coop/Barn/Apiary vs Companion vs Horse), Feed & Production Timers (`12–24h`), Offline Shelter Cap Rule, Pet Bond & Cosmetic Slots
  - `src/server/`: Livestock Health/Hunger Job, Pet Follow/Emote State, Shelter Recovery Logic (`H6`), Horse Carry Bonus
  - `src/client/` & `Art`: Animal Sprites (`32x32`–`64x64 px`), Shoulder-Pet Layer (หนู/นก), Pet Hats/Collars, Horse & Saddle Cosmetics
- **จุดที่รอเคาะผ่าน `reference-research`:** ระยะเวลาป่วยจนตายของปศุสัตว์, ค่ายารักษา/ค่าไถ่ศูนย์พักพิง, จำนวนสัตว์เลี้ยงคู่ใจสูงสุดต่อคน, ค่าพลัง Light Utility เฉพาะพันธุ์, และจำนวนช่องขนของที่ม้าเพิ่ม

---

## Domain I: Fishing, Foraging, Mining & Gathering *(6 ระบบ: `I1–I6` · ⏭️ หลัง MVP)*
- **เอกสารหลัก:** `docs/game-design/08-fishing-and-foraging.md`, `docs/benchmarks/07-stardew-benchmark.md`, `docs/game-design/11-endgame-systems.md`
- **สถานะปัจจุบัน (ครบทุกตัว `ชัดระดับแนวคิด` · `Q6` ปิดครบ 100% · มติเจ้าของงาน รอทีมรีวิว/ยืนยัน):** `I1` (ตกปลา Stardew-style ไม่หยุดเวลา เชื่อมปุ๋ยปลา/อาหารบัฟ), `I2` (เอาครบ: Crab Pot ขโมยของข้างในได้ห้ามขโมยตัวลอบ / Panning / Fish Pond), `I3` (เอาครบ: Casual Foraging + สมุนไพรทำยา `H3`/`E5` + Mushroom Log + Green Rain), `I4` (เอาครบ: Fish Smoker & Dehydrator), `I5` (แม่น้ำเมืองปลอดภัย vs บึงป่าลึก & Tent Kit ดักปล้นได้หล่นเฉพาะของรอบนั้นและเสบียง ไม่เสียเครื่องมือหลัก/สัตว์คู่ใจ; ท่าเรือ & สะพานปลดผ่าน Town Era รีเซ็ตทุก `36 วัน`), `I6` (เหมืองเมืองปลอดภัย vs โบราณสถานใต้ป่า `24/7` ใช้กฎหล่นของรอบนั้นเหมือนป่าลึก)
- **Ownership:**
  - `src/shared/`: Fish/Forage/Ore Loot Tables (Season + Weather + Time), Fishing Minigame Params, Node Respawn & Expedition Drop Rules
  - `src/server/`: Server-Authoritative Loot & Spawn Nodes, Crab Pot Ownership/Theft Check, Ruins PvE+PvP Room
  - `src/client/`: Fishing Minigame UI, Water Sparkle (Panning), Mine/Ruins Lighting
- **จุดที่เปิดไว้จูนตอนเทส:** เวลาร่ายขโมยลอบดักปลา และอัตราส่วนของที่หล่นเมื่อพลาดในป่าลึก/โบราณสถาน
