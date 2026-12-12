CREATE TABLE "stamina_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"player_id" integer NOT NULL,
	"action" text NOT NULL,
	"amount" double precision NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "stamina_events_amount_pos" CHECK ("stamina_events"."amount" > 0)
);
--> statement-breakpoint
ALTER TABLE "stamina_events" ADD CONSTRAINT "stamina_events_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "stamina_events_player_time_idx" ON "stamina_events" USING btree ("player_id","created_at");