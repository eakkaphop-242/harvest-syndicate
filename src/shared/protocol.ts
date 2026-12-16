import { z } from "zod";

/**
 * สัญญา Client ↔ Server จุดเดียว (มติ docs/tech/19 ข้อ 0.7 · issue #39)
 *
 * - Client ส่ง message ชื่อ `<module>.<action>` + ซองข้อมูล `{ reqId, data }`
 * - Server ตอบ `ack` ทุกคำสั่ง: `{ reqId, name, ok, code? }` — `code` เป็น enum เท่านั้น
 *   ไม่ส่งข้อความ error ดิบ (FE แปล code เป็นข้อความเอง)
 * - Client ส่งแค่ "เจตนา" — server ตรวจระยะ/Stamina/cooldown เอง
 * - เพิ่ม message ใหม่: เพิ่มใน `ClientMessages` ด้านล่าง แล้วให้โมดูลฝั่ง server ใช้ schema จากที่นี่
 */

// ---------- ตัวช่วย Zod สำหรับตัวเลข (int, ไม่ติดลบ, มีขอบเขตเสมอ) ----------

/** จำนวนเต็มไม่ติดลบ ต้องระบุเพดานทุกครั้ง (กันส่งค่ามหาศาล/ทศนิยม/NaN) */
export const uint = (max: number) => z.number().int().min(0).max(max);
/** จำนวนเต็มตั้งแต่ 1 ขึ้นไป (เช่น จำนวนชิ้น) */
export const posInt = (max: number) => z.number().int().min(1).max(max);

/** reqId ที่ client ตั้งเอง ใช้จับคู่ ack — วนกลับได้ ไม่ต้องไม่ซ้ำตลอดไป */
export const ReqId = uint(0xffff_ffff);

/** ซองข้อมูลทุก message จาก client */
export const envelope = <T extends z.ZodType>(data: T) => z.object({ reqId: ReqId, data }).strict();

// ---------- รหัสผลลัพธ์ ----------

/**
 * รหัสใน ack — โมดูลเพิ่มรหัสของตัวเองที่นี่ (ขึ้นต้นด้วย id โมดูล เช่น "farming.not_tilled")
 * ห้ามใส่ข้อความ/ตัวเลขลงในรหัส
 */
export const AckCode = z.enum([
  "invalid_payload", //   รูปแบบผิด (Zod ไม่ผ่าน / ไม่มีซอง)
  "unknown_message", //   ชื่อ message ไม่มีในระบบ
  "rate_limited", //      ส่งถี่เกิน (ไม่ประมวลผล)
  "busy", //              คิวคำสั่งของผู้เล่นคนนี้เต็ม
  "not_allowed", //       ทำไม่ได้ในสถานะนี้ (ใช้ทั่วไป)
  "internal_error", //    server พัง — รายละเอียดอยู่ใน log ฝั่ง server เท่านั้น
  "ledger.insufficient_funds", // เงินไม่พอ (db/ledger.ts)
  // --- ทำฟาร์ม (#76) ---
  "farm.cooldown", //           กดถี่กว่าคูลดาวน์ Action (BALANCE.actions)
  "farm.out_of_range", //       ไม่ใช่ช่องตรงหน้า (รดน้ำ: หรือช่องที่ยืน)
  "farm.no_permission", //      ไม่ใช่แปลงของตัวเอง
  "farm.invalid_tile", //       ช่องทำแบบนี้ไม่ได้ (ไม่ใช่ที่ดิน/ทึบ/พรวนแล้ว/ยังไม่พรวน/มีพืช/ไม่มีพืช)
  "farm.invalid_item", //       ไอเทมใช้กับคำสั่งนี้ไม่ได้ (เช่น หว่านของที่ไม่ใช่เมล็ด, ปุ๋ยที่ยังไม่เปิด)
  "farm.no_item", //            ไม่มีไอเทมนั้นในกระเป๋า
  "farm.already_fertilized", // ช่องนี้ใส่ปุ๋ยรอบปลูกนี้แล้ว
  "farm.not_enough_stamina", // Stamina ไม่พอ
  "farm.not_ready", //          พืชยังไม่สุก
  "farm.wrong_season", //       หว่านเมล็ดไม่ตรงฤดูปัจจุบัน (ไม่เสียเมล็ด)
  "farm.backpack_full", //      กระเป๋าเต็ม เก็บเกี่ยวไม่ได้ (ไม่มีอะไรเปลี่ยน)
  "farm.land_locked", //        โซนที่ดินนี้ยังไม่ปลดล็อก (B6)
  // --- ขโมย (#83) · ระยะ/ช่อง/สุก/Stamina/คูลดาวน์ใช้รหัส farm.* ด้านบน ---
  "crime.own_plot", //    แปลงตัวเอง ขโมยไม่ได้ (ใช้เก็บเกี่ยว)
  "crime.casting", //     กำลังร่ายขโมยอยู่แล้ว
  "crime.no_cast", //     ไม่ได้ร่ายอยู่ (ยกเลิกไม่ได้)
  "crime.capped", //      ฟาร์มนี้ถึงเพดานโดนขโมยใน 24 ชม.แล้ว (BALANCE.theft.farmDamageCap*)
  "crime.shielded", //    ฟาร์มนี้มีเกราะหลังโดนปล้น
  "crime.new_account", // โจรยังไม่ผ่านเกณฑ์กันไอดีรอง: บัญชีใหม่ไป หรือใช้ Stamina ผลิตจริงใน 24 ชม.ไม่ถึง (BALANCE.antiAlt)
  "crime.no_target", //   หวดช่องที่ไม่มีใครยืน (ไม่หัก Stamina)
  "crime.target_immune", // เป้าเพิ่งโดนหวด ยังอยู่ในช่วงอมตะ (BALANCE.theft.swat.hitImmunitySeconds · ไม่หัก Stamina)
  // --- ของบนพื้น (#83 ส่วน 2) ---
  "inventory.nothing_here", // ไม่มีของบนพื้นที่ช่องนั้น
  "inventory.reserved", //     ของนั้นเจ้าของฟาร์มยังจองเก็บอยู่ (BALANCE.theft.dropOwnerOnlyPickupSeconds)
  // --- ทำปุ๋ย (#79) ---
  "inventory.not_enough_rotten", // ผักเน่าในกระเป๋าไม่พอทำปุ๋ยจำนวนที่ขอ (BALANCE.crops.fertilizer.compost.rottenPerBag)
  // --- ฝาก/ถอนของ (#202) · ระยะ/เจ้าของ/ไม่มีของ/กระเป๋าเต็มใช้รหัส farm.* ด้านบน ---
  "inventory.no_store", //    ช่องนั้นไม่มีที่เก็บของ
  "inventory.wrong_store", // ที่เก็บนี้ไม่รับของชิ้นนี้ (เช่น เครื่องมือใส่ Silo, ผักเน่าใส่ Shipping Bin)
  "inventory.store_full", //  ความจุไม่พอสำหรับจำนวนที่ฝาก (ไม่มีอะไรเปลี่ยน)
  // --- ตกปลา I1 (#212) ---
  "fishing.not_in_zone", // ไม่ยืนใน nearshore/offshore/reef fishing zone
  "fishing.boat_required", // offshore/reef ต้องอยู่บนเรือ
  "fishing.no_pool", // ฤดูนี้โซนนี้ไม่มีปลาที่รอจับ
  "fishing.cooldown", // กดตกบ่อยเกินคูลดาวน์
  "fishing.active", // มีรอบตกปลาที่ยังไม่จบ
  "fishing.not_active", // ไม่มีรอบตกปลาที่กำลังเล่น
  "fishing.not_biting", // ยังไม่มีสัญญาณให้เกี่ยวเบ็ด
  "fishing.not_fighting", // คำสั่งคุมใช้ได้เฉพาะช่วงสู้กับปลา
  // --- เรือพาย (#212) ---
  "boat.not_at_dock", // ไม่อยู่จุดขึ้นเรือ
  "boat.not_in_boat", // ไม่ได้กำลังบังคับเรือ
  "boat.no_safe_dock", // ไม่มีจุดลงเรือปลอดภัย
  // --- เคลียร์พื้นที่/ของป่า ---
  "foraging.no_node", // ไม่มีตอไม้/หิน/หญ้าตรงช่องนี้ (หรือเพิ่งถูกเก็บไป)
  "foraging.wrong_tool", // ต้องใช้เครื่องมือให้ตรงชนิด (ขวาน/อีเต้อ/เคียว)
  // --- สัญญาจ้างบอดี้การ์ด (F1 / #133) ---
  "contracts.self_hire", // จ้างตัวเองไม่ได้
  "contracts.not_found", // ไม่พบสัญญาจ้าง
  "contracts.already_exists", // มีสัญญาจ้างที่รอรับหรือกำลังใช้งานกับคนนี้อยู่แล้ว
  "contracts.invalid_state", // สถานะสัญญาไม่รองรับคำสั่งนี้
]);
export type AckCode = z.infer<typeof AckCode>;

// ---------- บัญชี/ล็อกอิน (#37) — HTTP `/api/auth/*`, `/api/character` ตอบ `{ ok, code? }` ----------

/** รหัสผลของ API บัญชี (HTTP) — client แปลเป็นข้อความเอง */
export const AccountCode = z.enum([
  "account.unauthenticated", //      ยังไม่ล็อกอิน / session หมดอายุ
  "account.bad_origin", //           เรียกจากเว็บที่ไม่ได้อยู่ในรายการ AUTH_ALLOWED_ORIGINS
  "account.google_not_configured", // server ยังไม่ได้ตั้ง GOOGLE_CLIENT_ID/SECRET
  "account.google_failed", //        ล็อกอิน Google ไม่สำเร็จ (state ผิด/หมดเวลา/แลก code ไม่ได้)
  "account.has_character", //        บัญชีนี้มีตัวละครแล้ว (1 บัญชี = 1 ตัวละคร)
  "account.no_character", //         ยังไม่มีตัวละคร (ต้องสร้างก่อนเข้าเกม)
  "account.invalid_name", //         ชื่อผิดรูปแบบ/ยาวสั้นเกิน
  "account.name_taken", //           ชื่อซ้ำกับคนอื่น
  "account.has_debt", //             ลบไม่ได้: ยังมีบิลค้าง
  "account.in_jail", //              ลบไม่ได้: ติดคุก
  "account.delete_cooldown", //      เพิ่งลบตัวละครไป ต้องรอก่อนลบอีก
  "invalid_payload",
]);
export type AccountCode = z.infer<typeof AccountCode>;

export const CharacterGender = z.enum(["male", "female", "unspecified"]);
export type CharacterGender = z.infer<typeof CharacterGender>;

export const SkinTone = z.enum(["porcelain", "fair", "warm", "tan", "brown", "deep"]);
export type SkinTone = z.infer<typeof SkinTone>;

export const EyeColor = z.enum(["brown", "hazel", "green", "blue", "gray", "violet"]);
export type EyeColor = z.infer<typeof EyeColor>;

export const HairStyle = z.enum(["short", "sidePart", "spiky", "bob", "long", "curly", "ponytail", "braid"]);
export type HairStyle = z.infer<typeof HairStyle>;

export const HairColor = z.enum(["black", "darkBrown", "brown", "auburn", "blonde", "silver", "blue", "pink"]);
export type HairColor = z.infer<typeof HairColor>;

export const Headwear = z.enum(["none", "strawHat", "beret", "bonnet", "beanie", "flowerCrown"]);
export type Headwear = z.infer<typeof Headwear>;

export const Glasses = z.enum(["none", "round", "square", "thin"]);
export type Glasses = z.infer<typeof Glasses>;

export const TopStyle = z.enum(["workShirt", "blouse", "tunic", "overalls", "vest", "sweater"]);
export type TopStyle = z.infer<typeof TopStyle>;

export const ClothingColor = z.enum(["cream", "brown", "red", "orange", "yellow", "green", "blue", "purple", "rose"]);
export type ClothingColor = z.infer<typeof ClothingColor>;

export const BottomStyle = z.enum(["trousers", "shorts", "skirt"]);
export type BottomStyle = z.infer<typeof BottomStyle>;

export const ShoeStyle = z.enum(["boots", "shoes", "sandals", "sneakers"]);
export type ShoeStyle = z.infer<typeof ShoeStyle>;

export const ShoeColor = z.enum(["brown", "black", "cream", "red", "green", "blue"]);
export type ShoeColor = z.infer<typeof ShoeColor>;

export const CharacterAppearance = z.object({
  gender: CharacterGender,
  skinTone: SkinTone,
  eyeColor: EyeColor,
  hairStyle: HairStyle,
  hairColor: HairColor,
  headwear: Headwear,
  glasses: Glasses,
  topStyle: TopStyle,
  topColor: ClothingColor,
  bottomStyle: BottomStyle,
  bottomColor: ClothingColor,
  shoeStyle: ShoeStyle,
  shoeColor: ShoeColor,
}).strict();
export type CharacterAppearance = z.infer<typeof CharacterAppearance>;

export const DEFAULT_CHARACTER_APPEARANCE: CharacterAppearance = {
  gender: "unspecified",
  skinTone: "warm",
  eyeColor: "brown",
  hairStyle: "short",
  hairColor: "darkBrown",
  headwear: "none",
  glasses: "none",
  topStyle: "workShirt",
  topColor: "green",
  bottomStyle: "trousers",
  bottomColor: "brown",
  shoeStyle: "boots",
  shoeColor: "brown",
};

export const CharacterCreate = z.object({
  name: z.string(),
  appearance: CharacterAppearance,
}).strict();
export type CharacterCreateInput = z.infer<typeof CharacterCreate>;

/**
 * close code ตอน server ตัดการเชื่อมต่อห้อง (WebSocket 4000–4999)
 * - `replaced`: บัญชีเดียวกันเข้าจากแท็บ/เครื่องอื่น → อันเก่าถูกเตะ (มติ 19 ข้อ 0.4) อย่าต่อกลับเอง
 * - `characterDeleted`: ตัวละครถูกลบ
 * join ไม่ผ่าน (ยังไม่ล็อกอิน/ยังไม่มีตัวละคร) → `joinOrCreate` reject พร้อม code 4401/4403
 */
export const CloseCode = { replaced: 4100, characterDeleted: 4101 } as const;
export const JoinErrorCode = { unauthenticated: 4401, noCharacter: 4403, badOrigin: 4400 } as const;

/** คำตอบมาตรฐานทุกคำสั่ง · `reqId` เป็น null เมื่ออ่าน reqId จากซองไม่ได้ */
export const Ack = z.object({
  reqId: ReqId.nullable(),
  name: z.string(),
  ok: z.boolean(),
  code: AckCode.optional(),
});
export type Ack = z.infer<typeof Ack>;

/** ชื่อ message ฝั่ง server → client */
export const ServerMessages = {
  ack: "ack",
  /** ผลจับปลา I1: ส่งถึงผู้เล่นที่กดตก (#212) */
  fishingCatch: "fishing.catch",
  /** สถานะส่วนตัวของมินิเกมตกปลา I1 */
  fishingProgress: "fishing.progress",
  /** รอบตกปลาจบโดยไม่ได้ปลา */
  fishingEscaped: "fishing.escaped",
  /** ถึงเจ้าของฟาร์มที่ออนไลน์: มีคนเริ่มร่ายขโมย — **ไม่มีข้อมูลตัวโจร** (มติ docs/game-design/09 ข้อ 2.3) */
  raidAlert: "crime.raidAlert",
  /** ถึงเจ้าของฟาร์ม: การร่ายที่เตือนไปจบแล้ว (ผลลัพธ์) */
  raidEnded: "crime.raidEnded",
  /** ถึงโจร: การร่ายของตัวเองจบ (สำเร็จได้ของอะไร / ถูกยกเลิกเพราะอะไร) */
  castEnded: "crime.castEnded",
  /** ถึงคนโดนหวด: ช้าถึงเมื่อไร / ของหล่นไหม (ตำแหน่งใหม่หลังกระเด็นมาทาง state) */
  swatted: "crime.swatted",
  /** ข้อความแชทในเมือง (F / Social) */
  chatMessage: "chat.message",
} as const;

/** ผลการร่ายขโมย — ค่าเดียวกับ `theft_events.outcome` */
export const TheftOutcome = z.enum([
  "success",
  "cancelled", //    โจรปล่อยปุ่มเอง
  "outOfRange", //   ขยับห่างเป้าเกิน 1 ช่อง / ย้ายแมป / หลุดเน็ต
  "interrupted", //  ผักหายก่อนร่ายจบ (เจ้าของเก็บไปแล้ว ฯลฯ) · หวดไล่ (#83 ส่วน 2)
  "blocked", //      ร่ายจบแล้วแต่ฟาร์มถึงเพดาน (มีโจรอื่นเอาไปก่อน)
  "backpackFull", // กระเป๋าโจรเต็ม
]);
export type TheftOutcome = z.infer<typeof TheftOutcome>;
const TileOut = { zone: z.string(), tileX: z.number().int(), tileY: z.number().int() };
export const RaidAlert = z.object({ ...TileOut, plot: z.string(), endsAt: z.number() }).strict();
export const RaidEnded = z.object({ ...TileOut, outcome: TheftOutcome }).strict();
export const CastEnded = z.object({
  outcome: TheftOutcome,
  items: z.array(z.object({ itemId: z.string(), star: z.number().int().nullable(), count: z.number().int() })).optional(),
}).strict();
export type RaidAlert = z.infer<typeof RaidAlert>;
export type RaidEnded = z.infer<typeof RaidEnded>;
export type CastEnded = z.infer<typeof CastEnded>;
export const Swatted = z.object({ slowUntil: z.number(), dropped: z.boolean() }).strict();
export type Swatted = z.infer<typeof Swatted>;

export const FishingCatch = z.object({
  itemId: z.string(),
  name: z.string(),
  rarity: z.enum(["common", "uncommon", "rare"]),
  zone: z.enum(["nearshore", "offshore", "reef"]),
  star: z.number().int().min(1).max(3),
}).strict();
export type FishingCatch = z.infer<typeof FishingCatch>;

export const ChatMessage = z.object({
  id: z.string(),
  sessionId: z.string(),
  name: z.string(),
  zone: z.string(),
  text: z.string(),
  sentAt: z.number(),
}).strict();
export type ChatMessage = z.infer<typeof ChatMessage>;

export const FishingProgress = z.object({
  phase: z.enum(["waiting", "hook", "fight"]),
  cue: z.number().int().min(0).max(3),
  cues: z.number().int().min(1).max(3),
  deadlineAt: z.number().nullable(),
  fishPosition: z.number().min(0).max(100),
  playerPosition: z.number().min(0).max(100),
  tension: z.number().min(0).max(100),
  lineStrength: z.number().min(0).max(100),
  progress: z.number().min(0).max(100),
}).strict();
export type FishingProgress = z.infer<typeof FishingProgress>;

export const FishingEscaped = z.object({
  reason: z.enum(["missed_hook", "left_zone", "cancelled", "too_slack", "line_broke", "backpack_full", "server_error"]),
}).strict();
export type FishingEscaped = z.infer<typeof FishingEscaped>;

// ---------- message จาก client (รวมทุกโมดูลไว้ที่นี่) ----------

/** เพดานพิกัดช่องในแมป (กันค่ามหาศาล — ไม่ใช่ค่าเกม) */
export const MAP_MAX_TILES = 1023;
/** id ไอเทม เช่น `seed.spring.fast`, `fertilizer.compost` */
export const ItemId = z.string().max(64).regex(/^[a-z][a-zA-Z0-9]*(\.[a-zA-Z0-9]+)*$/);
const Tile = { tileX: uint(MAP_MAX_TILES), tileY: uint(MAP_MAX_TILES) };

/**
 * ทะเบียน message จาก client: ชื่อ → schema ของ `data`
 * ตอนนี้มีแค่ `dev.*` (ไว้ลองบนเครื่อง) — โมดูลจริงตัวแรก (movement/farming) เพิ่มที่นี่
 * ตัวอย่าง: `"farming.till": z.object({ tx: uint(MAP_MAX), ty: uint(MAP_MAX) })`
 */
export const ClientMessages = {
  /** เดิน: ส่งแค่ทิศ (-1/0/1) และสถานะวิ่ง (sprint) ตอนเปลี่ยน — server ขยับเองทุก tick 20 Hz (docs/tech/19 ข้อ 0.7) */
  "movement.move": z.object({
    dx: z.union([z.literal(-1), z.literal(0), z.literal(1)]),
    dy: z.union([z.literal(-1), z.literal(0), z.literal(1)]),
    sprint: z.boolean().optional(),
  }).strict(),
  /** ทำฟาร์ม (#76): ส่งช่องเป้าหมาย — server ตรวจว่าเป็นช่องตรงหน้าจริง (รดน้ำ: หรือช่องที่ยืน) */
  "farm.till": z.object(Tile).strict(),
  "farm.water": z.object(Tile).strict(),
  "farm.plant": z.object({ ...Tile, itemId: ItemId }).strict(),
  "farm.fertilize": z.object({ ...Tile, itemId: ItemId }).strict(),
  "farm.harvest": z.object(Tile).strict(),
  /** ขโมย (#83): เริ่มร่ายที่ช่องตรงหน้า — server จบให้เองเมื่อครบเวลา (`crime.castEnded`) · ปล่อยปุ่ม = `crime.stealCancel` */
  "crime.steal": z.object(Tile).strict(),
  "crime.stealCancel": z.object({}).strict(),
  /** หวดไล่ (#83 ส่วน 2): ช่องตรงหน้า — server หาเองว่าใครยืนอยู่ */
  "crime.swat": z.object(Tile).strict(),
  /** เก็บของบนพื้น 1 กอง: ช่องตรงหน้าหรือช่องที่ยืน */
  "inventory.pickup": z.object(Tile).strict(),
  /** เรือพายชั่วคราว (#212): ขึ้น/ลงเฉพาะจุดท่าเรือหรือฝั่งที่กำหนด */
  "boat.enter": z.object({}).strict(),
  "boat.exit": z.object({}).strict(),
  /** เริ่มรอบตกปลา I1; ผลจับตัดสินหลังมินิเกมฝั่ง server */
  "fishing.cast": z.object({}).strict(),
  /** เกี่ยวเมื่อมีสัญญาณกัด */
  "fishing.hook": z.object({}).strict(),
  /** คุมตำแหน่งตามปลาและกด/ปล่อยเพื่อกรอสาย */
  "fishing.control": z.object({
    reeling: z.boolean(),
    steering: z.union([z.literal(-1), z.literal(0), z.literal(1)]),
  }).strict(),
  /** ยกเลิกรอบตกปลา */
  "fishing.cancel": z.object({}).strict(),
  /** แชทในเมือง: ส่งข้อความสั้น ๆ ออกไปให้เพื่อนในหมู่บ้านเห็น + บอลลูนบนหัว */
  "chat.send": z.object({ text: z.string().trim().min(1).max(160) }).strict(),
  /** เคลียร์ตอไม้/ก้อนหิน/หญ้ารก ด้วยขวาน/อีเต้อ/เคียว */
  "foraging.clear": z.object(Tile).strict(),
  /** ปุ่ม "ทำปุ๋ย": ผักเน่าในกระเป๋า → ปุ๋ยหมัก `bags` ถุง (client คิดจำนวนสูงสุดด้วย `compostFromRotten`) · เพดาน 1000 กันค่ามหาศาล ไม่ใช่ค่าเกม */
  "inventory.makeCompost": z.object({ bags: posInt(1000) }).strict(),
  /** ฝาก: กระเป๋าช่อง `slot` → ที่เก็บที่ช่อง tileX,tileY (ตรงหน้าหรือช่องที่ยืน) */
  "inventory.deposit": z.object({ ...Tile, slot: uint(255), itemId: z.string().min(1).max(64), qty: posInt(1000) }).strict(),
  /** ถอน: `id` = แถวของในที่เก็บ (จาก `GET /api/character` → `stores`) */
  "inventory.withdraw": z.object({ ...Tile, id: posInt(0x7fff_ffff), qty: posInt(1000) }).strict(),
  // --- dev เท่านั้น (ปิดเมื่อ NODE_ENV=production) — ใช้ลอง protocol บนเครื่อง: `pnpm try:protocol` ---
  "dev.echo": z.object({ n: uint(1000) }).strict(),
  "dev.fail": z.object({}).strict(),
  "dev.spend": z.object({ amount: posInt(1000) }).strict(),
  "dev.teleport": z.object({ zone: z.string().min(1).max(64) }).strict(),
} satisfies Record<string, z.ZodType>;
export type ClientMessageName = keyof typeof ClientMessages;

/** ชื่อ message ต้องเป็น `<module>.<action>` ตัวพิมพ์เล็ก */
export const MESSAGE_NAME = /^[a-z][a-z0-9]*\.[a-z][a-zA-Z0-9]*$/;
