-- Scanned/signed lease agreement PDF for each lease. Required by Tel Aviv
-- arnona and Mei Avivim water on every transfer submission, so we collect it
-- once per lease rather than having the agent upload to each provider
-- individually.

ALTER TABLE "leases" ADD COLUMN "lease_agreement_key" text;--> statement-breakpoint
ALTER TABLE "leases" ADD COLUMN "lease_agreement_name" text;--> statement-breakpoint
ALTER TABLE "leases" ADD COLUMN "lease_agreement_mime" text;--> statement-breakpoint
ALTER TABLE "leases" ADD COLUMN "lease_agreement_size" integer;--> statement-breakpoint
ALTER TABLE "leases" ADD COLUMN "lease_agreement_uploaded_at" timestamp;
