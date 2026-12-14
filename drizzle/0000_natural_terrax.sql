CREATE EXTENSION IF NOT EXISTS postgis;
--> statement-breakpoint
CREATE TABLE "analytics_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"branch_id" integer,
	"event_type" text NOT NULL,
	"city_slug" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "benchmark_rates" (
	"id" serial PRIMARY KEY NOT NULL,
	"provider_key" text NOT NULL,
	"provider_name" text NOT NULL,
	"currency_code" text NOT NULL,
	"buy_rate" numeric(10, 4) NOT NULL,
	"sell_rate" numeric(10, 4) NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "branches" (
	"id" serial PRIMARY KEY NOT NULL,
	"network_id" integer NOT NULL,
	"city_id" integer NOT NULL,
	"district_id" integer,
	"slug" text NOT NULL,
	"address_uk" text NOT NULL,
	"landmark_uk" text,
	"external_desk_id" integer,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	"location" geometry(point),
	"phone" text,
	"working_hours" jsonb NOT NULL,
	"features" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"trust_score" integer DEFAULT 85 NOT NULL,
	"is_verified" boolean DEFAULT false NOT NULL,
	"is_pinned" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "branches_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "cities" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name_uk" text NOT NULL,
	"name_locative_uk" text NOT NULL,
	"center_lat" double precision NOT NULL,
	"center_lng" double precision NOT NULL,
	"default_zoom" integer DEFAULT 12 NOT NULL,
	"population" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "cities_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "currencies" (
	"code" text PRIMARY KEY NOT NULL,
	"name_uk" text NOT NULL,
	"name_genitive_uk" text NOT NULL,
	"symbol" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "current_rates" (
	"id" serial PRIMARY KEY NOT NULL,
	"branch_id" integer NOT NULL,
	"currency_code" text NOT NULL,
	"buy_rate" numeric(10, 4) NOT NULL,
	"sell_rate" numeric(10, 4) NOT NULL,
	"wholesale_buy_rate" numeric(10, 4),
	"wholesale_sell_rate" numeric(10, 4),
	"wholesale_min_amount" integer DEFAULT 1000,
	"source" text DEFAULT 'scraper' NOT NULL,
	"is_quarantined" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "districts" (
	"id" serial PRIMARY KEY NOT NULL,
	"city_id" integer NOT NULL,
	"slug" text NOT NULL,
	"name_uk" text NOT NULL,
	"type" text DEFAULT 'district' NOT NULL,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	"location" geometry(point)
);
--> statement-breakpoint
CREATE TABLE "networks" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"legal_entity" text,
	"nbu_license" text,
	"website" text,
	"scraper_key" text,
	"data_source_type" text DEFAULT 'scraper' NOT NULL,
	"is_partner" boolean DEFAULT false NOT NULL,
	"partner_tier" text DEFAULT 'free' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "networks_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "rate_reports" (
	"id" serial PRIMARY KEY NOT NULL,
	"branch_id" integer NOT NULL,
	"currency_code" text NOT NULL,
	"report_type" text NOT NULL,
	"comment" text,
	"ip_hash" text NOT NULL,
	"status" text DEFAULT 'new' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sync_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"adapter_key" text NOT NULL,
	"status" text NOT NULL,
	"updated_count" integer DEFAULT 0 NOT NULL,
	"quarantined_count" integer DEFAULT 0 NOT NULL,
	"message" text,
	"executed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "analytics_events" ADD CONSTRAINT "analytics_events_branch_id_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "benchmark_rates" ADD CONSTRAINT "benchmark_rates_currency_code_currencies_code_fk" FOREIGN KEY ("currency_code") REFERENCES "public"."currencies"("code") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "branches" ADD CONSTRAINT "branches_network_id_networks_id_fk" FOREIGN KEY ("network_id") REFERENCES "public"."networks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "branches" ADD CONSTRAINT "branches_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "public"."cities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "branches" ADD CONSTRAINT "branches_district_id_districts_id_fk" FOREIGN KEY ("district_id") REFERENCES "public"."districts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "current_rates" ADD CONSTRAINT "current_rates_branch_id_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "current_rates" ADD CONSTRAINT "current_rates_currency_code_currencies_code_fk" FOREIGN KEY ("currency_code") REFERENCES "public"."currencies"("code") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "districts" ADD CONSTRAINT "districts_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "public"."cities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rate_reports" ADD CONSTRAINT "rate_reports_branch_id_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "benchmark_provider_currency_idx" ON "benchmark_rates" USING btree ("provider_key","currency_code");--> statement-breakpoint
CREATE INDEX "branches_city_idx" ON "branches" USING btree ("city_id");--> statement-breakpoint
CREATE INDEX "branches_district_idx" ON "branches" USING btree ("district_id");--> statement-breakpoint
CREATE INDEX "branches_location_gist_idx" ON "branches" USING gist ("location");--> statement-breakpoint
CREATE UNIQUE INDEX "current_rates_branch_currency_idx" ON "current_rates" USING btree ("branch_id","currency_code");--> statement-breakpoint
CREATE INDEX "current_rates_currency_idx" ON "current_rates" USING btree ("currency_code");--> statement-breakpoint
CREATE UNIQUE INDEX "districts_city_slug_idx" ON "districts" USING btree ("city_id","slug");--> statement-breakpoint
CREATE INDEX "districts_location_gist_idx" ON "districts" USING gist ("location");--> statement-breakpoint
CREATE INDEX "rate_reports_branch_idx" ON "rate_reports" USING btree ("branch_id");