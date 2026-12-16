CREATE TABLE "player_skills" (
	"player_id" integer NOT NULL,
	"skill" text NOT NULL,
	"xp" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "player_skills_player_id_skill_pk" PRIMARY KEY("player_id","skill")
);
--> statement-breakpoint
CREATE TABLE "npc_affinity" (
	"player_id" integer NOT NULL,
	"npc_id" text NOT NULL,
	"points" integer DEFAULT 0 NOT NULL,
	"last_talk_offer_at" timestamp with time zone,
	"last_card_id" text,
	CONSTRAINT "npc_affinity_player_id_npc_id_pk" PRIMARY KEY("player_id","npc_id")
);
--> statement-breakpoint
CREATE TABLE "player_quests" (
	"id" serial PRIMARY KEY NOT NULL,
	"player_id" integer NOT NULL,
	"npc_id" text NOT NULL,
	"card_id" text NOT NULL,
	"title_th" text NOT NULL,
	"want_item_id" text NOT NULL,
	"want_qty" integer NOT NULL,
	"reward_gold" integer NOT NULL,
	"reward_affinity" integer NOT NULL,
	"reward_item_id" text,
	"reward_item_qty" integer DEFAULT 0 NOT NULL,
	"story_ask" text NOT NULL,
	"story_done" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "player_skills" ADD CONSTRAINT "player_skills_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "npc_affinity" ADD CONSTRAINT "npc_affinity_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "player_quests" ADD CONSTRAINT "player_quests_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "player_quests_player_status_idx" ON "player_quests" USING btree ("player_id","status");
