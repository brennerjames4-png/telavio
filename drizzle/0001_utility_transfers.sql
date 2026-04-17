-- Utility-transfer feature: tenants, leases, lease_tenants, listing_utilities,
-- utility_transfers. Scoped additions only — does not touch the existing
-- listings/agents/photos/analytics tables.

CREATE TYPE "public"."utility_type" AS ENUM('electricity', 'water', 'gas', 'arnona');--> statement-breakpoint
CREATE TYPE "public"."utility_transfer_status" AS ENUM('pending', 'form_generated', 'submitted', 'confirmed', 'failed');--> statement-breakpoint
CREATE TYPE "public"."lease_status" AS ENUM('draft', 'active', 'ended', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."electricity_provider" AS ENUM('iec', 'electra_power', 'cellcom_energy', 'pazgas_energy', 'hot_energy', 'amisragas_energy', 'bezeq_energy', 'partner_energy', 'other');--> statement-breakpoint
CREATE TYPE "public"."gas_provider" AS ENUM('pazgas', 'amisragas', 'supergas', 'dorgas', 'other');--> statement-breakpoint

CREATE TABLE "tenants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"full_name" text NOT NULL,
	"id_number" varchar(9),
	"phone" text,
	"email" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint

CREATE TABLE "leases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"listing_id" uuid NOT NULL,
	"agent_id" uuid NOT NULL,
	"status" "lease_status" DEFAULT 'draft' NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date,
	"monthly_rent" integer,
	"tenant_access_token" uuid DEFAULT gen_random_uuid() NOT NULL,
	"landlord_access_token" uuid DEFAULT gen_random_uuid() NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "leases_tenant_access_token_unique" UNIQUE("tenant_access_token"),
	CONSTRAINT "leases_landlord_access_token_unique" UNIQUE("landlord_access_token")
);
--> statement-breakpoint

CREATE TABLE "lease_tenants" (
	"lease_id" uuid NOT NULL,
	"tenant_id" uuid NOT NULL,
	"is_primary" boolean DEFAULT false NOT NULL,
	CONSTRAINT "lease_tenants_lease_id_tenant_id_pk" PRIMARY KEY("lease_id","tenant_id")
);
--> statement-breakpoint

CREATE TABLE "listing_utilities" (
	"listing_id" uuid PRIMARY KEY NOT NULL,
	"municipality_he" text,
	"current_payer_name" text,
	"current_payer_id_number" varchar(9),
	"current_payer_phone" text,
	"electricity_provider" "electricity_provider",
	"electricity_account_number" text,
	"electricity_meter_number" text,
	"water_corporation" text,
	"water_account_number" text,
	"water_meter_number" text,
	"gas_provider" "gas_provider",
	"gas_account_number" text,
	"arnona_account_number" text,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint

CREATE TABLE "utility_transfers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lease_id" uuid NOT NULL,
	"utility" "utility_type" NOT NULL,
	"status" "utility_transfer_status" DEFAULT 'pending' NOT NULL,
	"handover_meter_reading" text,
	"handover_date" date,
	"pdf_key" text,
	"pdf_generated_at" timestamp,
	"tenant_signature_png" text,
	"tenant_signed_at" timestamp,
	"landlord_signature_png" text,
	"landlord_signed_at" timestamp,
	"submitted_at" timestamp,
	"confirmed_at" timestamp,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint

-- Foreign keys
ALTER TABLE "tenants" ADD CONSTRAINT "tenants_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leases" ADD CONSTRAINT "leases_listing_id_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leases" ADD CONSTRAINT "leases_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lease_tenants" ADD CONSTRAINT "lease_tenants_lease_id_leases_id_fk" FOREIGN KEY ("lease_id") REFERENCES "public"."leases"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lease_tenants" ADD CONSTRAINT "lease_tenants_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "listing_utilities" ADD CONSTRAINT "listing_utilities_listing_id_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "utility_transfers" ADD CONSTRAINT "utility_transfers_lease_id_leases_id_fk" FOREIGN KEY ("lease_id") REFERENCES "public"."leases"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint

-- Indexes
CREATE INDEX "tenants_agent_idx" ON "tenants" USING btree ("agent_id");--> statement-breakpoint
CREATE INDEX "leases_agent_idx" ON "leases" USING btree ("agent_id");--> statement-breakpoint
CREATE INDEX "leases_listing_idx" ON "leases" USING btree ("listing_id");--> statement-breakpoint
CREATE INDEX "utility_transfers_lease_idx" ON "utility_transfers" USING btree ("lease_id");--> statement-breakpoint
CREATE UNIQUE INDEX "utility_transfers_lease_utility_idx" ON "utility_transfers" USING btree ("lease_id","utility");
