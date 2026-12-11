CREATE TABLE "player_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"player_id" integer NOT NULL,
	"kind" text NOT NULL,
	"amount" bigint DEFAULT 0 NOT NULL,
	"payload" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bills" (
	"id" serial PRIMARY KEY NOT NULL,
	"player_id" integer NOT NULL,
	"kind" text NOT NULL,
	"amount" bigint NOT NULL,
	"issued_at" timestamp with time zone NOT NULL,
	"late_fee" bigint DEFAULT 0 NOT NULL,
	"seized" bigint DEFAULT 0 NOT NULL,
	"paid_at" timestamp with time zone,
	"idempotency_key" text NOT NULL,
	CONSTRAINT "bills_amount_nonneg" CHECK ("bills"."amount" >= 0 and "bills"."late_fee" >= 0 and "bills"."seized" >= 0)
);
--> statement-breakpoint
ALTER TABLE "inventory_items" ADD COLUMN "moved_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "player_events" ADD CONSTRAINT "player_events_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bills" ADD CONSTRAINT "bills_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "player_events_player_time_idx" ON "player_events" USING btree ("player_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "bills_idempotency_key_uq" ON "bills" USING btree ("idempotency_key");--> statement-breakpoint
CREATE INDEX "bills_unpaid_idx" ON "bills" USING btree ("player_id") WHERE "bills"."paid_at" is null;