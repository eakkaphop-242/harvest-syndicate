CREATE TABLE "guard_contracts" (
	"id" serial PRIMARY KEY NOT NULL,
	"employer_id" integer NOT NULL,
	"guard_id" integer NOT NULL,
	"wage" integer DEFAULT 0 NOT NULL,
	"duration_seconds" integer NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "guard_contracts" ADD CONSTRAINT "guard_contracts_employer_id_players_id_fk" FOREIGN KEY ("employer_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "guard_contracts" ADD CONSTRAINT "guard_contracts_guard_id_players_id_fk" FOREIGN KEY ("guard_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "guard_contracts_employer_status_idx" ON "guard_contracts" USING btree ("employer_id","status");
--> statement-breakpoint
CREATE INDEX "guard_contracts_guard_status_idx" ON "guard_contracts" USING btree ("guard_id","status");
