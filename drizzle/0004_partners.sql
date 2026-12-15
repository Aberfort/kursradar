CREATE TABLE "partner_cashiers" (
	"id" serial PRIMARY KEY NOT NULL,
	"network_id" integer NOT NULL,
	"telegram_id" text NOT NULL,
	"label" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "partner_users" (
	"id" serial PRIMARY KEY NOT NULL,
	"network_id" integer NOT NULL,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"password_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "networks" ADD COLUMN "plan_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "partner_cashiers" ADD CONSTRAINT "partner_cashiers_network_id_networks_id_fk" FOREIGN KEY ("network_id") REFERENCES "public"."networks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partner_users" ADD CONSTRAINT "partner_users_network_id_networks_id_fk" FOREIGN KEY ("network_id") REFERENCES "public"."networks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "partner_cashiers_uq" ON "partner_cashiers" USING btree ("network_id","telegram_id");--> statement-breakpoint
CREATE UNIQUE INDEX "partner_users_email_uq" ON "partner_users" USING btree ("email");