import { index, integer, pgTable, primaryKey, serial, text } from "drizzle-orm/pg-core";
import { players, tstz } from "./core.js";

/** ทักษะผู้เล่น (E1 — เช่น farming) */
export const playerSkills = pgTable(
  "player_skills",
  {
    playerId: integer("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    skill: text("skill").notNull(),
    xp: integer("xp").notNull().default(0),
    updatedAt: tstz("updated_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.playerId, t.skill] })],
);

/** ความสนิทและช่วงพักการทอยคำขอต่อ NPC (F10) */
export const npcAffinity = pgTable(
  "npc_affinity",
  {
    playerId: integer("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    npcId: text("npc_id").notNull(),
    points: integer("points").notNull().default(0),
    lastTalkOfferAt: tstz("last_talk_offer_at"),
    lastCardId: text("last_card_id"),
  },
  (t) => [primaryKey({ columns: [t.playerId, t.npcId] })],
);

/** การ์ดคำขอ NPC ที่ผู้เล่นได้รับ (F10 — บันทึกทันทีที่ทอยออก กันรีโรล) */
export const playerQuests = pgTable(
  "player_quests",
  {
    id: serial("id").primaryKey(),
    playerId: integer("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    npcId: text("npc_id").notNull(),
    cardId: text("card_id").notNull(),
    titleTh: text("title_th").notNull(),
    wantItemId: text("want_item_id").notNull(),
    wantQty: integer("want_qty").notNull(),
    rewardGold: integer("reward_gold").notNull(),
    rewardAffinity: integer("reward_affinity").notNull(),
    rewardItemId: text("reward_item_id"),
    rewardItemQty: integer("reward_item_qty").notNull().default(0),
    storyAsk: text("story_ask").notNull(),
    storyDone: text("story_done").notNull(),
    status: text("status").notNull().default("active"),
    expiresAt: tstz("expires_at").notNull(),
    createdAt: tstz("created_at").notNull().defaultNow(),
    completedAt: tstz("completed_at"),
  },
  (t) => [index("player_quests_player_status_idx").on(t.playerId, t.status)],
);

/** สัญญาจ้างบอดี้การ์ดเฝ้าฟาร์ม (F1 / #133 — พักเงินกลาง Escrow, หมดอายุ/ยกเลิก = หมดสิทธิ์ทันที) */
export const guardContracts = pgTable(
  "guard_contracts",
  {
    id: serial("id").primaryKey(),
    employerId: integer("employer_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    guardId: integer("guard_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    wage: integer("wage").notNull().default(0),
    durationSeconds: integer("duration_seconds").notNull(),
    status: text("status").notNull().default("pending"), // "pending" | "active" | "completed" | "cancelled"
    startsAt: tstz("starts_at"),
    endsAt: tstz("ends_at"),
    createdAt: tstz("created_at").notNull().defaultNow(),
    endedAt: tstz("ended_at"),
  },
  (t) => [
    index("guard_contracts_employer_status_idx").on(t.employerId, t.status),
    index("guard_contracts_guard_status_idx").on(t.guardId, t.status),
  ],
);
