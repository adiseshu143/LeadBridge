CREATE TABLE "activity_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"buyer_id" uuid,
	"activity_type" text NOT NULL,
	"record_count" integer DEFAULT 1 NOT NULL,
	"description" text NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "buyers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"company_name" text NOT NULL,
	"company_website" text,
	"normalized_domain" text,
	"industry" text,
	"company_size" text,
	"business_type" text,
	"country" text NOT NULL,
	"state" text,
	"city" text,
	"company_linkedin" text,
	"contact_name" text,
	"designation" text,
	"department" text,
	"business_email" text,
	"normalized_email" text,
	"business_phone" text,
	"professional_profile" text,
	"requirement_title" text,
	"requirement_description" text,
	"required_skills" text,
	"hiring_type" text,
	"expected_budget" text,
	"currency" text DEFAULT 'USD',
	"openings" integer,
	"priority" text DEFAULT 'Medium' NOT NULL,
	"data_source" text DEFAULT 'Manual Entry' NOT NULL,
	"source_url" text,
	"verification_status" text DEFAULT 'Pending' NOT NULL,
	"verification_evidence" text,
	"lead_status" text DEFAULT 'New' NOT NULL,
	"tags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "export_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"file_name" text NOT NULL,
	"format" text NOT NULL,
	"applied_filters" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"selected_columns" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"record_count" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "import_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"file_name" text NOT NULL,
	"file_type" text NOT NULL,
	"total_records" integer NOT NULL,
	"valid_records" integer NOT NULL,
	"invalid_records" integer NOT NULL,
	"duplicate_records" integer NOT NULL,
	"imported_records" integer NOT NULL,
	"failed_records" integer NOT NULL,
	"duplicate_strategy" text NOT NULL,
	"status" text NOT NULL,
	"error_summary" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "saved_list_buyers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"list_id" uuid NOT NULL,
	"buyer_id" uuid NOT NULL,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "saved_lists" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"company_name" text,
	"role" text DEFAULT 'member' NOT NULL,
	"default_export_format" text DEFAULT 'xlsx' NOT NULL,
	"default_country" text DEFAULT 'United States' NOT NULL,
	"default_pagination_size" integer DEFAULT 25 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "activity_logs" ADD CONSTRAINT "activity_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_logs" ADD CONSTRAINT "activity_logs_buyer_id_buyers_id_fk" FOREIGN KEY ("buyer_id") REFERENCES "public"."buyers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "buyers" ADD CONSTRAINT "buyers_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export_history" ADD CONSTRAINT "export_history_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_history" ADD CONSTRAINT "import_history_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_list_buyers" ADD CONSTRAINT "saved_list_buyers_list_id_saved_lists_id_fk" FOREIGN KEY ("list_id") REFERENCES "public"."saved_lists"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_list_buyers" ADD CONSTRAINT "saved_list_buyers_buyer_id_buyers_id_fk" FOREIGN KEY ("buyer_id") REFERENCES "public"."buyers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_lists" ADD CONSTRAINT "saved_lists_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "activity_logs_user_id_idx" ON "activity_logs" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "activity_logs_created_at_idx" ON "activity_logs" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "buyers_user_id_idx" ON "buyers" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "buyers_country_idx" ON "buyers" USING btree ("country");--> statement-breakpoint
CREATE INDEX "buyers_industry_idx" ON "buyers" USING btree ("industry");--> statement-breakpoint
CREATE INDEX "buyers_normalized_email_idx" ON "buyers" USING btree ("normalized_email");--> statement-breakpoint
CREATE INDEX "buyers_normalized_domain_idx" ON "buyers" USING btree ("normalized_domain");--> statement-breakpoint
CREATE INDEX "buyers_lead_status_idx" ON "buyers" USING btree ("lead_status");--> statement-breakpoint
CREATE INDEX "buyers_verification_status_idx" ON "buyers" USING btree ("verification_status");--> statement-breakpoint
CREATE INDEX "buyers_created_at_idx" ON "buyers" USING btree ("created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "buyers_user_normalized_email_uidx" ON "buyers" USING btree ("user_id","normalized_email") WHERE "buyers"."normalized_email" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "export_history_user_id_idx" ON "export_history" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "export_history_created_at_idx" ON "export_history" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "import_history_user_id_idx" ON "import_history" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "import_history_created_at_idx" ON "import_history" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "saved_list_buyers_list_id_idx" ON "saved_list_buyers" USING btree ("list_id");--> statement-breakpoint
CREATE INDEX "saved_list_buyers_buyer_id_idx" ON "saved_list_buyers" USING btree ("buyer_id");--> statement-breakpoint
CREATE UNIQUE INDEX "saved_list_buyers_list_buyer_uidx" ON "saved_list_buyers" USING btree ("list_id","buyer_id");--> statement-breakpoint
CREATE INDEX "saved_lists_user_id_idx" ON "saved_lists" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "saved_lists_user_name_uidx" ON "saved_lists" USING btree ("user_id","name");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_uidx" ON "users" USING btree ("email");