CREATE TABLE "farm_tiles" (
	"id" serial PRIMARY KEY NOT NULL,
	"owner_id" integer NOT NULL,
	"tx" smallint NOT NULL,
	"ty" smallint NOT NULL,
	"crop_id" text,
	"planted_day" integer,
	"growth_days" integer DEFAULT 0 NOT NULL,
	"last_watered_day" integer,
	"last_eval_day" integer,
	"watered_every_day" boolean DEFAULT true NOT NULL,
	"fertilizer" text,
	"harvest_count" smallint DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inventory_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"player_id" integer NOT NULL,
	"container" text NOT NULL,
	"slot" smallint,
	"item_id" text NOT NULL,
	"qty" integer NOT NULL,
	"star" smallint,
	"rotten" boolean DEFAULT false NOT NULL,
	"aged_seconds" double precision DEFAULT 0 NOT NULL,
	"aged_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inventory_qty_pos" CHECK ("inventory_items"."qty" > 0),
	CONSTRAINT "inventory_star_range" CHECK ("inventory_items"."star" is null or "inventory_items"."star" between 1 and 5),
	CONSTRAINT "inventory_container" CHECK ("inventory_items"."container" in ('backpack','storageBox','silo','barn','fridge','shippingBin'))
);
--> statement-breakpoint
CREATE TABLE "market_items" (
	"item_id" text PRIMARY KEY NOT NULL,
	"supply_s" double precision DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "theft_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"thief_id" integer NOT NULL,
	"victim_id" integer NOT NULL,
	"target" text NOT NULL,
	"outcome" text NOT NULL,
	"item_id" text,
	"qty" integer DEFAULT 0 NOT NULL,
	"value" bigint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "theft_qty_nonneg" CHECK ("theft_events"."qty" >= 0 and "theft_events"."value" >= 0)
);
--> statement-breakpoint
ALTER TABLE "economy_ledger" DROP CONSTRAINT "economy_ledger_player_id_players_id_fk";
--> statement-breakpoint
ALTER TABLE "economy_ledger" ALTER COLUMN "player_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "economy_ledger" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone;--> statement-breakpoint
ALTER TABLE "economy_ledger" ALTER COLUMN "created_at" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "players" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone;--> statement-breakpoint
ALTER TABLE "players" ALTER COLUMN "created_at" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "telemetry_events" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone;--> statement-breakpoint
ALTER TABLE "telemetry_events" ALTER COLUMN "created_at" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "economy_ledger" ADD COLUMN "balance_after" bigint NOT NULL;--> statement-breakpoint
ALTER TABLE "economy_ledger" ADD COLUMN "ref_type" text;--> statement-breakpoint
ALTER TABLE "economy_ledger" ADD COLUMN "ref_id" text;--> statement-breakpoint
ALTER TABLE "economy_ledger" ADD COLUMN "idempotency_key" text;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "shield_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "last_seen_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "farm_tiles" ADD CONSTRAINT "farm_tiles_owner_id_players_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_items" ADD CONSTRAINT "inventory_items_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "theft_events" ADD CONSTRAINT "theft_events_thief_id_players_id_fk" FOREIGN KEY ("thief_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "theft_events" ADD CONSTRAINT "theft_events_victim_id_players_id_fk" FOREIGN KEY ("victim_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "farm_tiles_owner_xy_uq" ON "farm_tiles" USING btree ("owner_id","tx","ty");--> statement-breakpoint
CREATE INDEX "inventory_player_container_idx" ON "inventory_items" USING btree ("player_id","container");--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_slot_uq" ON "inventory_items" USING btree ("player_id","container","slot");--> statement-breakpoint
CREATE INDEX "theft_victim_time_idx" ON "theft_events" USING btree ("victim_id","created_at");--> statement-breakpoint
ALTER TABLE "economy_ledger" ADD CONSTRAINT "economy_ledger_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "ledger_idempotency_key_uq" ON "economy_ledger" USING btree ("idempotency_key");--> statement-breakpoint
CREATE INDEX "ledger_ref_idx" ON "economy_ledger" USING btree ("ref_type","ref_id");--> statement-breakpoint
ALTER TABLE "players" ADD CONSTRAINT "players_cash_nonneg" CHECK ("players"."cash" >= 0);