CREATE TABLE "rate_alerts" (
	"id" serial PRIMARY KEY NOT NULL,
	"chat_id" text NOT NULL,
	"city_slug" text NOT NULL,
	"currency_code" text NOT NULL,
	"operation" text DEFAULT 'buy' NOT NULL,
	"target_rate" numeric(10, 4) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"last_triggered_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "rate_alerts_chat_idx" ON "rate_alerts" USING btree ("chat_id");