ALTER TABLE "players" ADD COLUMN "presentation" text DEFAULT 'neutral' NOT NULL;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "outfit" text DEFAULT 'fieldwork' NOT NULL;--> statement-breakpoint
ALTER TABLE "players" ADD CONSTRAINT "players_presentation_valid" CHECK ("players"."presentation" IN ('masculine', 'feminine', 'neutral'));--> statement-breakpoint
ALTER TABLE "players" ADD CONSTRAINT "players_outfit_valid" CHECK ("players"."outfit" IN ('fieldwork', 'marketday', 'traveler'));