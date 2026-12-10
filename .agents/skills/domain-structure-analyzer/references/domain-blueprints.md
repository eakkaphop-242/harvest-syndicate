# Domain Architecture Blueprints (`A–I`)

เอกสารอ้างอิงสำหรับ Skill `domain-structure-analyzer`: สรุปโครงสร้าง ขอบเขต Ownership และจุดที่ยังต้องเคาะของทั้ง **9 Domains (56 ระบบย่อย)** ใน *Harvest Syndicate* *(ตัด `A4` Safe Hibernation ออกแล้ว)*

---

## Domain A: Core World, Time & Seasons *(4 ระบบ: `A1, A2, A3, A5` — ตัด `A4` ออกแล้ว)*
- **เอกสารหลัก:** `docs/core/14-time-and-core-decisions.md`, `docs/game-design/11-endgame-systems.md`, `docs/game-design/17-dynamic-market-and-economy-spec.md`
- **สถานะปัจจุบัน (มติเจ้าของงาน รอทีมรีวิว/ยืนยัน):** `A1` (`ชัดระดับแนวคิด`: Persistent 24/7, ล็อก `1 วัน = 30 นาทีจริง` = กลางวัน 20 + กลางคืน 10, No Menu-Pause, บิล 24 ชม.), `A2` (`ชัดระดับแนวคิด`: 4 ฤดู, `1 ฤดู = 144 วันเกม / 72 ชม.จริง`, ผ่อนผันพืชเปลี่ยนฤดู `6–12 ชม.จริง`, ฤดูหนาวปลูกเฉพาะพืชเมืองหนาวกำไรต่ำ, ฝนรดน้ำฟรี + ฝน/พายุลดระยะตรวจจับตำรวจและหมา), `A3` (`ชัดระดับแนวคิด`: วิกฤตทุก 4 ฤดู/12 วันจริง ภารกิจร่วมเมือง + ภัยลงฟาร์มรายคน เตือน `12 ชม.` + รับมือ `12 ชม.`, พลาดเสียหายผลผลิต+สิ่งปลูกสร้างชำรุดต้องซ่อม), `A5` (`ชัดระดับแนวคิด`: Soft Reset ทุก `36 วันจริง`/3 ปีเกม, เก็บสูตรคราฟหายากบางส่วน/สัตว์คู่ใจ/แฟชั่น/ของแต่งบ้าน/Museum, รีเซ็ตเลเวลทักษะและกิ่งพันธุ์เทพ, เงินรีเซ็ตแปลงแต้มเกียรติยศแลก Cosmetic/ฉายาเท่านั้น — `Q8` ปิดแล้ว) | **ตัดออก:** `A4` (Safe Hibernation)
- **Ownership:**
  - `src/shared/`: `WorldClock` (`30m/day`), `SeasonEnum`, `WeatherState`, `CalamityConfig`, `CharterCycleConfig` (`36d`)
  - `src/server/`: In-Memory World Clock Daemon, Seasonal Transition & Grace-Period Job, Annual Calamity Coordinator, Soft Reset Migration Script
  - `src/client/`: Day/Night Tint Shader, Weather Particles (ฝน/หิมะ/พายุ), กล่องเวลา/ฤดูมุมขวาบน, Calamity Alert HUD
  - `Art`: 4-Season Tile Palettes, Weather Overlays, Damaged Building States
- **จุดที่เปิดไว้จูนตอนเทส:** `%` ลดระยะตรวจจับตำรวจ/หมาตอนฝน/พายุ (`A2`), `%` เพดานเสียหายและสูตรค่าซ่อมวิกฤตประจำปี (`A3`), รายการสูตรคราฟหายากที่ติดตัวและอัตราแปลงแต้มเกียรติยศ (`A5`)

---

## Domain B: Farming, Crafting & Land *(7 ระบบ: `B1–B7`)*
- **เอกสารหลัก:** `docs/benchmarks/02-hayday-benchmark.md`, `docs/game-design/15-storage-backpack-and-map-layout.md`, `docs/game-design/16-character-actions-and-crafting.md`
- **สถานะปัจจุบัน (ครบทุกตัว `ชัดระดับแนวคิด` · มติเจ้าของงาน รอทีมรีวิว/ยืนยัน):** `B1` (ไม่รดน้ำแค่หยุดโตไม่เหี่ยวตาย, คุณภาพ 3 ขั้น ปกติ/เงิน/ทอง), `B2` (ไม้ยืนต้นอายุขัยจำกัดรอบแล้วเหี่ยวต้องโค่นด้วยขวาน/เลื่อย), `B3` (พันธุกรรม 6 ช่องยีนแบบ Rust `G/Y/H` + ยีนเสีย `W/X` ข่มแรงกว่า, ผสมข้ามพันธุ์ข้างเคียง, ตัดกิ่งโคลนปลูกซ้ำได้, รีเซ็ตทุก `36 วันจริง` + โจรแอบตัดกิ่งได้), `B4` (Silo/Barn สด-เน่า ขโมยไม่ได้ + Backpack + Shipping Bin ตัดรอบ `6 ชม.` และแยกไม่นับรวมเพดาน `25%`), `B5` (มีค่าความหิว Hunger บังคับกิน + เครื่องแปรรูปเวลาจริงต่อแม้ออฟไลน์ตั้งคิวจำกัดช่อง — `Q5` ข้อ 1 ปิดแล้ว), `B6` (แผนที่ 3 ชั้น, แปลงเริ่มต้นเสี่ยงต่ำโดยธรรมชาติขยายเกินพื้นฐานไม่ได้, ไม่ออนไลน์ `14 วันจริง` ย้าย Archive — `Q3` ปิดแล้ว), `B7` (ปลดสูตรตามทักษะ + ซื้อพิมพ์เขียว, สปริงเกอร์เติมน้ำ/Upkeep 24 ชม. `Q9` ปิดแล้ว, เครื่องมือชาร์จ `1x3`/`3x3` ยังกิน Stamina เกือบเท่าทำทีละช่อง)
- **Ownership:**
  - `src/shared/`: Crop Growth, 3-Tier Quality & Freshness Formulas, Rust 6-Slot Genetics Engine (`G/Y/H/W/X`), Hunger & Processing Queue Rules, Silo/Barn/Backpack Schemas, Crafting/Cooking Recipes
  - `src/server/`: PostgreSQL Plot/Tile & Genetics States, Shipping Bin Staggered Cutoff Worker (`6h`), Processing Real-Time Queue Worker, District Plot Allocator & 14-Day Archive Job
  - `src/client/`: Tile Grid Hitbox, Plant Growth & Genetics 6-Slot Tooltip UI, Hunger Bar HUD, Silo/Barn/Backpack UI, Workbench & Cooking UI
  - `Art`: Crop 4–5 Growth Stages + Withered/Stale State, Fruit Trees + Dead Stumps, Genetics Icons, Craftable Objects (`32x32`–`64x64 px`)
- **จุดที่เปิดไว้จูนตอนเทส:** ตัวคูณราคาเกรดคุณภาพ (`B1`), จำนวนรอบเก็บเกี่ยวไม้ยืนต้น (`B2`), เวลาร่ายตัดกิ่งโคลน (`B3`), อัตราความหิว/กติกาตอนออฟไลน์และช่องคิวเครื่องแปรรูป (`B5`)

---

## Domain C: Dynamic Economy, Shops, Tax & Export *(8 ระบบ: `C1–C8`)*
- **เอกสารหลัก:** `docs/game-design/03-economy-tax-pawn.md`, `docs/game-design/10-town-shops-and-events.md`, `docs/game-design/11-endgame-systems.md`, `docs/game-design/17-dynamic-market-and-economy-spec.md`
- **สถานะปัจจุบัน (ครบทุกตัว `ชัดระดับแนวคิด` · `Q4` ปิดครบ 100% · มติเจ้าของงาน รอทีมรีวิว/ยืนยัน):** `C1` (Hybrid Integral Slippage, Recovery 24–36 ชม., Demand Quotas, `own_produced_credit` Bulk Tax), `C2` (Price Floor Quota + บอร์ด/แผงเช่าในเมืองมีค่าธรรมเนียม + แผงหน้าฟาร์มแบบ Hay Day ปลอดภาษีพร้อมใบปลิวในเมือง แต่จำกัดช่อง/ผู้ซื้อเดินมาซื้อเอง/โดนขโมยได้และแยกเพดาน `25%`), `C3` (Cold Storage 8%/24 ชม. & Progressive Land Upkeep), `C4` (รอบบิล 24 ชม., NPC ยึดตามยอดค้างยกเว้นแปลงเริ่มต้น 1 แปลง/เครื่องมือพื้นฐาน/สัตว์คู่ใจ/แฟชั่น ผู้เล่นเลือกของได้ `-25%` คิด `75%` + ค่าปรับ; ลานประมูลห้ามเจ้าของเดิม/เพื่อนสหกรณ์ร่วม + เปิดขั้นต่ำ `70–80%` + ค่าธรรมเนียม `10%`), `C5` (จำกัดโควตาป้ายเมืองรายวัน + เก็บของป่า/ตกปลาพื้นฐาน + รับจ้างผู้เล่นอื่นยกเว้นเกณฑ์ `Q4` + อาหารราคาถูกกันหิว), `C6` (ร้าน NPC, พ่อค้าเร่ & ตลาดมืด), `C7` (Port Export + คาราวานเปิดปล้น `24/7` เฉพาะส่วนที่ขนไหวสูงสุด `30–50%`), `C8` (Futures เบี้ยวสัญญายึดมัดจำคืนผู้ซื้อ + ติดป้ายเสียเครดิตชั่วคราว; ประกันภัยพิบัติ & คาราวานจ่ายชดเชยไม่เกิน `50–70%` ซื้อและจ่ายเบี้ยล่วงหน้า)
- **Ownership:**
  - `src/shared/`: Supply/Demand Integral Curves, Bulk Tax + `own_produced_credit` Rules, Anti-Alt Thresholds (`6h` age + `50` stamina/24h), Upkeep Cost Calculator, Pawn/Seizure (`-25%`) & Auction (`10%` fee) Rules, Insurance & Futures Validators
  - `src/server/`: PostgreSQL ACID Ledger (Wallet, Orders, Roadside Stalls, Pawn Contracts, Seizure, Auction Bids, Futures, Insurance) + Weekly Meta Telemetry, In-Memory Price Cache, 24h Billing Cron
  - `src/client/`: Preact / HTML+CSS UI Overlay สำหรับ Market Board, Roadside Stall & Town Flyer UI, Bulk Tax Preview, Pawn/Seizure/Auction House, Insurance/Futures Modals (ฟอนต์ไทยคมชัด)
- **จุดที่เปิดไว้จูนตอนเทส:** จำนวนช่องและเวลาร่ายขโมยแผงหน้าฟาร์ม (`C2`), อัตราค่าปรับและลำดับยึดอัตโนมัติตอนออฟไลน์ (`C4`), ระยะเวลาติดป้ายเสียเครดิต Futures และอัตราเบี้ยประกัน (`C8`), โควตาป้ายเมืองรายวัน (`C5`)

---

## Domain D: Risk-Reward, Crime, Defense & Jail *(7 ระบบ: `D1–D7`)*
- **เอกสารหลัก:** `docs/game-design/09-crime-defense-and-jail.md`, `docs/game-design/04-risk-social-world.md`, `docs/core/14-time-and-core-decisions.md`
- **สถานะปัจจุบัน:** `D3` (Light PvP Knockback+Slow), `D5` (สายขาว/มืดจากการกระทำ) = `ชัดระดับแนวคิด` | **ค้าง:** `D1` (ขโมย Anytime ช้า — ปิด `Q4` แล้วว่าเพดาน `25%` นับรวมต่อฟาร์มเหยื่อ, Shipping Bin & แผงหน้าฟาร์มแยกเพดาน, แอบตัดกิ่งโคลนได้, เหลือนิยามฐานเพดาน/จูนเวลาร่าย), `D2` (หมาสัญญาจ้าง/รั้ว/กับดัก — ฝน/พายุลดระยะตรวจจับ), `D4` (ร่องรอย/ค่าหัว — ปิด `Q4` หักค่าธรรมเนียมรางวัล `30–50%` + ห้ามเพื่อนสหกรณ์รับ + ตัวหลักยังติดคุกและจ่ายส่วนต่างเต็ม), `D6` (ขโมย NPC & ของร้อน), `D7` (ตำรวจ & ระบบคุก)
- **Ownership:**
  - `src/shared/`: Steal Channeling Config, Damage Cap (`25%`/victim farm) & Post-Raid Shield Rules, Knockback/Slow Combat Constants, Stolen/Hot Tag & Bounty Anti-Alt Rules
  - `src/server/`: Colyseus AI (หมาเฝ้าแปลง, ตำรวจ Cone of Vision & Chase + Weather Penalty), Channeling Validation & Interrupt, Jail Timer & Prison Labor Sync
  - `src/client/`: Stealth Tint/Indicator, Channeling Progress Bar, Raid Toast Alerts, Cone of Vision ไฟฉายตำรวจ
  - `Art`: `Sneak`, `Channel_Interact`, `Hurt_Knockback`, Rope Trap, Guard Dog, Police Officer, Jail Cells
- **เคาะแล้ว (รอทีมยืนยัน):** เวลาร่าย `20 วินาที`/Shipping Bin `45 วินาที`, เพดาน `25%`/ฟาร์มเหยื่อ/`24 ชม.จริง` นับรวมทุกไอดี (Shipping Bin & แผงหน้าฟาร์มแยกเพดาน), หมาใช้รัศมี/ตำรวจใช้ Cone of Vision (ฝน/พายุลดระยะ), รางวัลค่าหัวหักค่าธรรมเนียม `30–50%` + ห้ามสหกรณ์รับ, ของร้อนฟอก `60 นาที`, ติดคุกสูงสุด `15 นาที`, แหกคุก `5 รอบ`/ครั้ง
- **Blockers ที่ต้องเคาะ:** อัตราค่าหัว, ราคาล้างค่าหัว/ประกันตัว, เพดานรายได้ขโมย NPC ต่อวัน, ระดับความหายากและ % ป้องกัน, กฎโกดัง NPC (`D6`), ผู้เล่นออฟไลน์กับการจับกุม, Prison Labor, นิยามฐานเพดาน `25%` — ดู `docs/09` หัวข้อ 6

---

## Domain E: Character Status, Dressing & Forest Quests *(4 ระบบ: `E1–E4`)*
- **เอกสารหลัก:** `docs/game-design/04-risk-social-world.md`, `docs/05-art-controls-ui-spec.md`, `docs/game-design/08-fishing-and-foraging.md`
- **สถานะปัจจุบัน:** `E2` (แต่งตัว/บ้าน/คฤหาสน์ Modular Sprites) = `ชัดระดับแนวคิด` | **ค้าง:** `E1` (Action Status Progression), `E3` (ของป่าลึก & Secret Quest — `Q6`)
- **Ownership:**
  - `src/shared/`: Skill XP Curves (Farming, Mining, Foraging, Fishing, Combat, Stealth, Animal Care), Stamina Reduction Caps, Secret Quest Clue Flags
  - `src/server/`: Player Profile & Cosmetic Ownership (PG), Expedition Loot & Clue State
  - `src/client/`: Modular Paper-Doll Layer Composer (`64x64 px`), Status/Skill Window, Cosmetic Wardrobe
  - `Art`: `64x64 px` Modular Layers (`Body`, `Pants`, `Shirt`, `Hair`, `Hat`, `Tool`)
- **Blockers ที่ต้องเคาะ:** ตัวคูณของ `E1` ไม่ให้ผู้เล่นเก่าผูกขาดตลาด, การเชื่อมของป่าเข้าวัตถุดิบจำเป็นของฟาร์ม/เมือง (`Q6`)

---

## Domain F: Town Hub, Society, Politics & Events *(9 ระบบ: `F1–F9`)*
- **เอกสารหลัก:** `docs/game-design/10-town-shops-and-events.md`, `docs/game-design/11-endgame-systems.md`, `docs/game-design/04-risk-social-world.md`
- **สถานะปัจจุบัน:** `F4` (Living Records & Chronicle), `F6` (Town Hub & Facilities) = `ชัดระดับแนวคิด`; `F5` (Derby/Valley), `F7` (Events Calendar), `F9` (Museum & Monuments) = `เสนอเพิ่ม` | **ค้าง:** `F1` (สหกรณ์/แก๊ง/สัญญาจ้าง — ตัดปล่อยกู้ไป `C9`), `F2` (ตำแหน่งเมือง), `F3` (Town Eras), `F8` (สายลับ/คว่ำบาตร/ถอดถอน)
- **Ownership:**
  - `src/shared/`: Contract/Loan Schemas, Town Era Thresholds, Election/Term Rules, Event Calendar Definitions
  - `src/server/`: Persistent Town Hub Colyseus Room, Contract Escrow & Loan Enforcement (PG), Town Era Pool, Chronicle Recorder
  - `src/client/`: Tiled Map ของ Town Hub (`F6`), Notice Board / Guild / Election / Museum UI Overlays
- **Blockers ที่ต้องเคาะ:** ขอบเขตอำนาจของนายก/สารวัตร/เจ้าตลาด (`F2`) และกลไกถอดถอน (`F8`), สัญญาจ้างกัน Alt-Account (`Q4`)

---

## Domain G: Web 2D Multiplayer Infrastructure, Actions & UX *(4 ระบบ: `G1–G4`)*
- **เอกสารหลัก:** `docs/05-art-controls-ui-spec.md`, `docs/tech/12-tech-stack-and-art-pipeline.md`, `docs/game-design/16-character-actions-and-crafting.md`
- **สถานะปัจจุบัน:** `G1` (Single Node/Colyseus App + PG, No Redis, No Menu-Pause), `G2` (Phaser 3 + Hybrid Thai HUD), `G4` (Action/Tool Matrix & Animation States) = `ชัดระดับแนวคิด`; `G3` (Edit Mode / QoL) = `เสนอเพิ่ม`
- **Ownership:**
  - `src/shared/`: Input Intent Payloads, Validation Helpers, Shared Tile/Map Constants
  - `src/server/`: Embedded Colyseus Room Lifecycle, Zone Teleport/Handshake (Town ↔ Farm District ↔ Wilds), Rate Limiter, Weekly Telemetry Views
  - `src/client/`: Phaser 3 Boot/Scene Pipeline, Camera Pixel-Perfect (`pixelArt: true`), Hotbar/HUD Preact Overlay, Mobile Fallback Controls
- **สถานะ Blockers:** Scope ของ **MVP Vertical Slice (`Q7`)** และเงื่อนไขกัน Alt-Account (`Q4`) **ปิดครบแล้ว ✅** — พร้อมเดินหน้า Milestone 1+ หลังทีมรีวิวยืนยันมติ Domain A/B/C

---

## Domain H: Productive Livestock & Companion Pets *(7 ระบบ: `H1–H7`)*
- **เอกสารหลัก:** `docs/game-design/06-livestock-and-pets.md`, `docs/game-design/17-dynamic-market-and-economy-spec.md`
- **สถานะปัจจุบัน:** `H1` (โรงเรือน/ทุ่งหญ้า), `H2` (สูตรอาหารสัตว์ `Fresh 1:1 / Stale 1.35:1` vs NPC `1.15x`), `H4` (สัตว์เลี้ยงคู่ใจ: หมา/แมว/หนู/นก — Cozy/Cosmetics) = `ชัดระดับแนวคิด` | **ค้าง:** `H3` (`ยังไม่กลม` สุขภาพ/ตาย/โดนขโมย-ยึดไหม — `Q5`), `H5` (ความสามารถเฉพาะ หมา/แมว/หนู — ส่วนนกเคาะเป็น Price Alert แล้ว), `H6` (`ยังไม่กลม` การได้มา/ผสมพันธุ์/กฎคุ้มครองสัตว์คู่ใจ)
- **Ownership:**
  - `src/shared/`: Animal Types (Coop/Barn/Apiary vs Companion), Feed & Production Timers (`12–24h` feed trough!), Pet Bond & Cosmetic Slots
  - `src/server/`: Livestock Health/Hunger Job, Pet Follow/Emote State, Shelter Recovery Logic (`H6`)
  - `src/client/` & `Art`: Animal Sprites (`16x16`–`64x64 px`), Shoulder-Pet Layer (หนู/นก), Pet Hats/Collars
- **Blockers ที่ต้องเคาะ:** ตอบ `Q5` ข้อ 2–4 (ข้อ 1 เรื่องอาหาร/ความหิวปิดแล้ว ✅) — โดยเฉพาะการแยกบทบาทหมาคู่ใจ (`H5`) กับหมาเฝ้าแปลง (`D2`) และปศุสัตว์โดนยึด/ขโมยได้ไหม (`H3`)

---

## Domain I: Fishing, Foraging, Mining & Gathering *(6 ระบบ: `I1–I6`)*
- **เอกสารหลัก:** `docs/game-design/08-fishing-and-foraging.md`, `docs/benchmarks/07-stardew-benchmark.md`, `docs/game-design/11-endgame-systems.md`
- **สถานะปัจจุบัน:** `I1` (ตกปลา Stardew-style ไม่หยุดเวลา) = `ชัดระดับแนวคิด`; `I2` (Crab Pot/Panning/Fish Pond), `I3` (Casual Foraging/Mushroom Log/Green Rain), `I4` (Fish Smoker/Dehydrator) = `เสนอเพิ่ม` | **ค้าง:** `I5` (ความเสี่ยงบึงป่าลึก, ขโมย Crab Pot, Tent Kit — `Q6`), `I6` (เหมือง & โบราณสถาน PvE+PvP)
- **Ownership:**
  - `src/shared/`: Fish/Forage/Ore Loot Tables (Season + Weather + Time), Fishing Minigame Params, Node Respawn Rules
  - `src/server/`: Server-Authoritative Loot & Spawn Nodes, Crab Pot Ownership/Theft Check, Ruins PvE+PvP Room
  - `src/client/`: Fishing Minigame UI, Water Sparkle (Panning), Mine/Ruins Lighting
- **Blockers ที่ต้องเคาะ:** กฎความเสี่ยงโซนน้ำ/ลอบดัก/Tent Kit (`I5`, `Q6`) และกฎ PvP ในโบราณสถาน (`I6`)
