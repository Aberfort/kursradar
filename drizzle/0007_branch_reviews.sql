CREATE TABLE "branch_reviews" (
	"id" serial PRIMARY KEY NOT NULL,
	"branch_id" integer NOT NULL,
	"author_name" text NOT NULL,
	"rating" integer NOT NULL,
	"comment" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"ip_hash" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"moderated_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "branch_reviews" ADD CONSTRAINT "branch_reviews_branch_id_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "branch_reviews_branch_status_idx" ON "branch_reviews" USING btree ("branch_id","status","created_at");--> statement-breakpoint
CREATE INDEX "branch_reviews_status_idx" ON "branch_reviews" USING btree ("status","created_at");