// จุดเดียวสำหรับตัวเลขบาลานซ์ — ปรับจาก Weekly Meta Report (docs/12, docs/19)
// ใส่เฉพาะค่าที่มีมติเคาะเป็นตัวเลขชัดเจนแล้ว (มติเจ้าของงาน รอทีมรีวิว/ยืนยัน); ตัวเลขที่เป็นช่วงหรือยังเปิดให้จูนตอนเทสไม่ล็อกค่าตายตัวที่นี่
export const BALANCE = {
  /** 1 วันในเกม = 30 นาทีจริง (กลางวัน 20 นาที + กลางคืน 10 นาที) — มติ A1 (docs/14) */
  gameDayRealMinutes: 30,
  /** ช่วงกลางวันต่อ 1 วันเกม (นาทีจริง) — มติ A1 */
  daylightRealMinutes: 20,
  /** ช่วงกลางคืนต่อ 1 วันเกม (นาทีจริง) — มติ A1 */
  nightRealMinutes: 10,
  /** 1 ฤดู = 144 วันเกม (72 ชม.จริง / 3 วันจริง @ 30 นาที/วัน) — มติ A1/A2 (docs/14, docs/17) */
  seasonDays: 144,
  /** ปฏิทิน 12 เดือน: 1 เดือน = 48 วันเกม = 1 วันจริง, 1 ฤดู = 3 เดือน — มติ 2026-12-10 (docs/14 ข้อ 1.1) */
  calendar: {
    monthsPerYear: 12,
    monthsPerSeason: 3,
    monthDays: 48,
  },
  /** อากาศ: สุ่ม 1 ครั้งต่อวันจริง (= 1 เดือน) ทั้งเซิร์ฟ · จำนวนวันต่อฤดู (3 วันจริง) แบบแน่นอน สุ่มแค่ว่าวันไหน — มติ 2026-12-10 */
  weather: {
    /** จำนวนวันจริงที่ฝนตกต่อฤดู (ฤดูร้อนเป็นพายุ) */
    rainDaysPerSeason: { spring: 1, summer: 1, autumn: 1, winter: 0 },
    /** ฤดูหนาว: วันหิมะต่อฤดู (นับเป็นการรดน้ำ) */
    snowDaysPerWinter: 2,
    /** วันฝนในฤดูร้อนเป็นพายุ */
    summerRainIsStorm: true,
    /** พยากรณ์ล่วงหน้ากี่วันจริง (วันนี้ + พรุ่งนี้) */
    forecastDays: 1,
  },
  /** ชุดเริ่มต้นผู้เล่นใหม่ (นอกจากเครื่องมือไม้ครบชุด) — มติ 2026-12-10 (docs/14 ข้อ 1.1, docs/proposals/demo-m1-and-q14.md ข้อ 1) */
  starter: {
    /** เมล็ดช่อง fast ของฤดูปัจจุบัน 1 ถุง */
    seedSlot: 'fast',
    seedCount: 8,
    coins: 50,
  },
  /** ตัวเลขพืชตั้งต้น Demo (จูนหลัง playtest) — มติ 2026-12-10 (docs/14 ข้อ 1.1, docs/references/27) */
  crops: {
    /** รดน้ำแล้วดินชุ่มกี่ชม.จริง (ฝนนับเป็นการรด) · ดินแห้ง = หยุดโต ไม่ตาย */
    soilWetRealHours: 24,
    /** 4 ช่องต่อฤดู: เวลาโต (นาทีจริง), ราคาเมล็ด, ราคาขายระดับปกติ — ชื่อพืชรอทีมคัด (Issue #49) */
    slots: {
      fast: { growRealMinutes: 30, seedPrice: 10, sellPrice: 30 },
      medium: { growRealMinutes: 240, seedPrice: 50, sellPrice: 150 },
      /** โตแรก 1 วันจริง แล้วเก็บซ้ำทุก 1 เดือน (1 วันจริง) · ฤดูละ 1 ชนิด */
      regrow: { growRealMinutes: 1440, regrowRealMinutes: 1440, seedPrice: 150, sellPrice: 120, yieldPerHarvest: 3 },
      long: { growRealMinutes: 2880, seedPrice: 200, sellPrice: 600 },
    },
    cropsPerSeason: 4,
    /** เปลี่ยนฤดู: ผักสุกเก็บได้อีกกี่ชม.จริง · ผักดิบหยุดโตทันทีแล้วเหี่ยวเมื่อครบ — มติ 2026-12-10 */
    seasonChangeGraceRealHours: 24,
    /** ฤดูหนาวขายได้ 80% → กำไรเหลือ ~0.7× (ใกล้ Coral Island) ตามมติ A2 "กำไรต่ำกว่าฤดูอื่น" — รีวิวรอบ 3 2026-12-10 */
    winterSellMultiplier: 0.8,
    /** โอกาสได้เพิ่ม 1 ผล (สุ่มครั้งเดียว) เฉพาะพืชเก็บครั้งเดียว — มติ 2026-12-10 */
    extraYieldChance: 0.1,
    /**
     * คุณภาพ 5 ดาว (แบบ Coral Island) — มติ 2026-12-10 (docs/14 ข้อ 1.1)
     * โอกาสเมื่อรดน้ำครบตลอดช่วงโต (รดไม่ครบ = 1★ เสมอ) · 2★ และ 5★ ไม่ออกจากการรดน้ำ —
     * 5★ ได้จากทักษะปลูก (E1 เพิ่มโอกาส ไม่เพิ่มราคา) / ปุ๋ยเท่านั้น (โอกาสยังไม่เคาะ)
     */
    qualityChanceWatered: { star4: 0.1, star3: 0.25 },
    /** ตัวคูณราคาตามดาว 1★–5★ (index 0 = 1★) */
    starPriceMultiplier: [1, 1.15, 1.3, 1.5, 2],
    /**
     * ปุ๋ย 3 สูตร ทยอยเปิด — มติ 2026-12-10 (docs/14 ข้อ 1.1, docs/proposals/fertilizers-and-weather-detection.md เรื่องที่ 1)
     * 1 สูตร/ช่อง/รอบปลูก · ปุ๋ยคุณภาพได้ผลเฉพาะแปลงที่รดน้ำครบตลอดช่วงโต (ไม่ครบ = 1★)
     * อัตราแปลงผักเน่า/เหี่ยว → Compost ยังไม่เคาะ (จูนตอนเทส)
     */
    fertilizer: {
      maxPerTile: 1,
      /** ดาว 3★ ขึ้นไปรวมกันไม่เกินนี้ (แบบ Stardew silver cap 0.75) */
      highStarChanceCap: 0.75,
      /** Demo: ปุ๋ยหมักจากผักเน่า/ผักเหี่ยว — โตไว 10% เฉพาะรอบโตแรก (ไม่ลดรอบเก็บซ้ำ) */
      compost: { growTimeMultiplier: 0.9 },
      /** MVP (มากับวัว H1): ปุ๋ยคอก — แทนโอกาสดาวตอนรดครบ */
      manure: { chanceWatered: { star4: 0.18, star3: 0.37 } },
      /** หลัง MVP (มากับตกปลา I1): ปุ๋ยปลา — ทางเดียวจากปุ๋ยที่ได้ 5★ + ดินชุ่มนานขึ้น */
      fishEmulsion: { chanceWatered: { star5: 0.1, star4: 0.25, star3: 0.4 }, soilWetRealHours: 36 },
    },
  },
  /** ผักที่เก็บแล้วเน่า — มติ 2026-12-10 (docs/14 ข้อ 1.1, docs/15 ข้อ 1) */
  spoilage: {
    /** ในกระเป๋า: ครบเท่านี้ลดดาว 1 ระดับ */
    dropQualityRealHours: 24,
    /** ในกระเป๋า: ครบเท่านี้เน่า (ขายไม่ได้ ใช้ทำปุ๋ยได้) */
    rotRealHours: 48,
    /** ตัวคูณความเร็วเวลาเน่าตามที่เก็บ (0 = หยุดเน่า) */
    rateMultiplier: { backpack: 1, storageBox: 0.5, silo: 0.5, barn: 0.5, fridge: 0 },
    /** ตู้เย็นในบ้าน — มติ 2026-12-10 (docs/15 ข้อ 1.4) · ค้างค่าไฟ = ใช้ rateMultiplier.storageBox */
    fridge: {
      /** นับเป็น "ชิ้น" ไม่ใช่ช่อง (ไม่ขึ้นกับขนาดกอง) แบบ Hay Day */
      startItems: 20,
      itemsPerUpgrade: 20,
      upgradePrices: [5000, 10000, 20000],
      /** ค่าไฟต่อรอบบิล 24 ชม.จริง เป็นสัดส่วนของมูลค่าของในตู้ (เท่าห้องเย็น C3) */
      electricityRatioPerBill: 0.08,
    },
  },
  /** กระเป๋า & คลัง — มติ 2026-12-10 (docs/15 ข้อ 1–2, docs/proposals/demo-m1-and-q14.md ข้อ 2) */
  storage: {
    backpack: {
      startSlots: 12,
      slotsPerUpgrade: 12,
      upgradePrices: [3000, 12000],
      /** ซ้อนได้กี่ชิ้นต่อช่อง · แยกช่องตามดาว/เน่า · ทั้งกองนับเวลาเน่าจากชิ้นที่เก่าที่สุด */
      stackSize: 30,
    },
    /** Silo/Barn นับเป็นชิ้น (แบบ Hay Day) · อัปเกรดด้วยชิ้นส่วน Asymmetric Drop (จำนวนชิ้นส่วน/เพดานยังไม่เคาะ) */
    silo: { startItems: 50, itemsPerUpgrade: 25 },
    barn: { startItems: 50, itemsPerUpgrade: 25 },
  },
  /** 1 มหายุค Soft Seasonal Reset (Charter Cycle) = 36 วันจริง (3 ปีในเกม) — มติ A5/Q8 (docs/11) */
  charterCycleRealDays: 36,
  /** รอบบิล Upkeep, ภาษี, และกำหนดไถ่ถอนจำนำ = ทุก 24 ชม.จริง (แยกจาก Shipping Bin ที่ตัดรอบทุก 6 ชม.จริง) — มติ C3/C4 (docs/14) */
  billingCycleHours: 24,
  /** เวลาตัดรอบพร้อมกันทั้งเซิร์ฟ (เริ่มเดือนเกมใหม่ = วันจริง, ออกบิล, สุ่มอากาศ, ตัด Bin ทุก 6 ชม. นับจากเวลานี้ → 04/10/16/22) — มติ 2026-12-11 (docs/tech/19 ข้อ 0.3) */
  worldCutoff: { hourLocal: 4, timeZone: 'Asia/Bangkok' },
  /** Action ทุกชนิด (G4/D3): ใช้กับช่องตรงหน้า 1 ช่อง (บัวรดน้ำใช้ช่องที่ยืนได้) · คูลดาวน์ 0.5 วิ · ร่ายขโมยขยับห่างเป้าเกิน 1 ช่อง = ยกเลิก — มติ 2026-12-11 */
  actions: { rangeTiles: 1, cooldownSeconds: 0.5 },
  /** รอบตัดจ่ายกระเช้าขายของหน้าบ้าน (Shipping Bin Staggered Cutoff) = ทุก 6 ชม.จริง — มติ B4 (docs/15, docs/17) */
  shippingBinCutoffHours: 6,
  /** Shipping Bin — มติ B4/Q3 (docs/15 ข้อ 2, docs/17 ข้อ 1.1 + §C) */
  shippingBin: {
    /** ค่าสะดวก (Convenience Fee) หักจากยอดขายผ่าน Bin */
    feeRatio: 0.1,
    /** ของต้องอยู่ใน Bin อย่างน้อยกี่วันเกมก่อนเข้ารอบตัด (กันโยนปุ๊บตัดปั๊บหนีโจร) */
    minDwellGameDays: 1,
  },
  /** จำนวนวันจริงที่ไม่ออนไลน์ก่อนย้ายแปลงเข้าคลังสำรอง (Archive) อัตโนมัติ — มติ B6 (docs/15) */
  inactiveArchiveDays: 14,
  /** Authoritative Colyseus Room Tick Rate (Hz) — G1 (docs/12) */
  tickRateHz: 20,
  /** เกณฑ์บัญชีขั้นต่ำกัน Alt-Account (ตลาด, ประมูล, ล่าค่าหัว, ประกันภัย — ยกเว้นงานรับจ้างตั้งตัวผู้เล่นใหม่) — มติ Q4 */
  antiAlt: {
    minAccountAgeHours: 6,
    minStaminaLast24h: 50,
  },
  /** ค่าขโมย/ป้องกันที่เคาะเป็นตัวเลขชัดแล้ว (โกดัง Silo/Barn ขโมยไม่ได้; Shipping Bin & แผงหน้าฟาร์มแยกไม่นับรวมในเพดาน 25%) — มติ D1/D2/Q3/Q4 */
  theft: {
    /** เวลาร่ายขโมยผักทั่วไป (วินาที/ต้น) — ค่าตั้งต้น จูนตอนเทสได้ */
    castSecondsCrop: 20,
    /** เวลาร่ายขโมยกระเช้าขายของหน้าบ้าน (วินาที) */
    castSecondsShippingBin: 45,
    /** เพดานความเสียหายสูงสุดต่อฟาร์มเหยื่อต่อ 24 ชม.จริง (นับรวมโจรทุกไอดี) */
    farmDamageCapRatio: 0.25,
    farmDamageCapWindowHours: 24,
    /** เพดานลดความเสียหายรวมของระบบป้องกันทุกชั้น (ห้ามกัน 100%) */
    maxTotalDefenseReductionRatio: 0.65,
    /** Gate 4 ส่วน Demo — มติเจ้าของงาน 2026-12-11 (docs/game-design/09 ข้อ 2.3) */
    /** ร่ายผักสำเร็จ 1 ครั้ง = ผลผลิตของต้นนั้นทั้งต้น (ดาวเดิม) · Bin ได้ของมูลค่าไม่เกินสัดส่วนนี้ของ Bin (อย่างน้อย 1 ชิ้น) */
    shippingBinMaxValueRatioPerCast: 0.2,
    /** Bin 1 ใบโดนขโมยสำเร็จได้กี่ครั้งต่อรอบตัด Bin (shippingBinCutoffHours) */
    shippingBinMaxSuccessPerCutoff: 1,
    /** หวดไล่ (D3): โดน 1 ที = ตัดร่ายทันที + กระเด็น + ช้า · โดนครบ hitsToDrop ภายใน hitsWindowSeconds = ของที่เพิ่งขโมยหล่น */
    swat: {
      knockbackTiles: 1,
      slowMultiplier: 0.5,
      slowSeconds: 2,
      hitImmunitySeconds: 0.5,
      hitsToDrop: 3,
      hitsWindowSeconds: 10,
    },
    /** ของที่ขโมยจากฟาร์มของคนตีที่ยังอยู่ในกระเป๋าโจรหล่นลงพื้น: เจ้าของเก็บได้คนเดียวช่วงนี้ แล้วใครก็เก็บได้ (ของหายจากพื้นเมื่อไรยังไม่เคาะ) */
    dropOwnerOnlyPickupSeconds: 60,
  },
  /** ค่าคงที่ระบบประมูล/ยึดทรัพย์ที่เคาะตัวเลขเดี่ยวแล้ว — มติ C4/Q4 (ราคาเปิด 70–80% และค่าปรับเปิดไว้จูนตอนเทส) */
  /** Stamina (G2/G4) — Design Review #2, มติเจ้าของงาน 2026-12-11 (docs/game-design/16 ข้อ 1.0) */
  stamina: {
    max: 100,
    /** ฟื้นเองแบบ lazy จาก timestamp ฝั่ง Server (เต็มจาก 0 ใน ~6.7 ชม.จริง) */
    regenPerRealHour: 15,
    /** ค่าแรงต่อครั้ง (ร่ายขโมยหักตอนเริ่มร่าย) — หว่าน/ใส่ปุ๋ย/เก็บเกี่ยว/คุย NPC = 0 */
    cost: { till: 2, water: 2, swat: 3, chop: 4, mine: 4, stealCast: 6 },
  },
  /** ผู้เล่นหายหลายวัน — Design Review #3, มติเจ้าของงาน 2026-12-11 (docs/game-design/03 ข้อ 3.1, docs/core/14) */
  absentPlayer: {
    /** ผ่อนผันบิลค้าง = 72 ชม.จริง (3 รอบบิล / 1 ฤดู) ไม่มีค่าปรับ ไม่ยึด */
    graceRealHours: 72,
    /** ค่าปรับต่อวันของยอดค้าง: วันที่ 4–5 = 5%, วันที่ 6 ขึ้นไป = 10% */
    lateFeePerDay: [
      { fromDay: 4, ratio: 0.05 },
      { fromDay: 6, ratio: 0.1 },
    ],
    /** ลำดับยึดอัตโนมัติหลังหมดผ่อนผัน (ยึดเท่ายอดค้างเท่านั้น · ของห้ามยึด 4 อย่างไม่แตะ) */
    seizureOrder: ['cash', 'silo', 'livestock', 'extraPlots'],
    /** ป้ายเตือนเมื่อผ่อนผันเหลือไม่เกินกี่ชั่วโมง */
    warnWhenGraceLeftHours: 24,
  },
  seizureAndAuction: {
    /** ค่าธรรมเนียมลานประมูลของหลุดจำนำ */
    auctionFeeRatio: 0.1,
    /** ส่วนลดตีราคาทรัพย์สินที่ผู้เล่นเลือกให้ NPC ยึด (คิดที่ 75% ของราคาตลาด = ต่ำกว่าตลาด 25%) */
    seizureValuationDiscountRatio: 0.25,
  },
} as const;
