CREATE TABLE "job_runs" (
	"job" text NOT NULL,
	"period_key" integer NOT NULL,
	"ran_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "job_runs_job_period_key_pk" PRIMARY KEY("job","period_key")
);
--> statement-breakpoint
CREATE TABLE "weather_days" (
	"day" integer PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "weather_kind" CHECK ("weather_days"."kind" in ('sunny','rain','storm','snow'))
);
--> statement-breakpoint
CREATE TABLE "world_meta" (
	"id" smallint PRIMARY KEY DEFAULT 1 NOT NULL,
	"epoch" timestamp with time zone NOT NULL,
	"world_seed" integer NOT NULL,
	"cycle_no" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "world_meta_single_row" CHECK ("world_meta"."id" = 1)
);
