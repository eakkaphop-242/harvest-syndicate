ALTER TABLE "stamina_events" DROP CONSTRAINT "stamina_events_amount_pos";--> statement-breakpoint
ALTER TABLE "stamina_events" ADD COLUMN "points" double precision DEFAULT 0 NOT NULL;--> statement-breakpoint
UPDATE "stamina_events" SET "points" = "amount" WHERE "action" IN ('till', 'water', 'chop', 'mine');--> statement-breakpoint
ALTER TABLE "stamina_events" ADD CONSTRAINT "stamina_events_amount_pos" CHECK ("stamina_events"."amount" >= 0 and "stamina_events"."points" >= 0 and "stamina_events"."amount" + "stamina_events"."points" > 0);