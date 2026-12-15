CREATE TABLE "rate_history" (
	"id" serial PRIMARY KEY NOT NULL,
	"city_slug" text NOT NULL,
	"currency_code" text NOT NULL,
	"best_buy" numeric(10, 4) NOT NULL,
	"best_sell" numeric(10, 4) NOT NULL,
	"avg_buy" numeric(10, 4) NOT NULL,
	"avg_sell" numeric(10, 4) NOT NULL,
	"branch_count" integer NOT NULL,
	"captured_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "rate_history_lookup_idx" ON "rate_history" USING btree ("city_slug","currency_code","captured_at");