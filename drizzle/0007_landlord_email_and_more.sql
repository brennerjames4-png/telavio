-- Combined migration for the "finish the loop" pass:
--   1. Landlord email on listing_utilities — unlocks sending packets to the
--      landlord and lets us collect it in the landlord signing portal.
--   2. attachment_target_utility on lease_messages — lets senders tag which
--      utility a photo/PDF is relevant to, so submission packets include
--      only relevant evidence.
--   3. Expand packet_dispatch_status enum with delivered/bounced/complained —
--      populated by the Resend webhook so dispatch history shows real
--      delivery state rather than just "we tried".

ALTER TABLE "listing_utilities" ADD COLUMN "current_payer_email" text;--> statement-breakpoint

ALTER TABLE "lease_messages" ADD COLUMN "attachment_target_utility" "utility_type";--> statement-breakpoint

-- Postgres enum ALTER syntax: values are added one at a time.
ALTER TYPE "public"."packet_dispatch_status" ADD VALUE IF NOT EXISTS 'delivered';--> statement-breakpoint
ALTER TYPE "public"."packet_dispatch_status" ADD VALUE IF NOT EXISTS 'bounced';--> statement-breakpoint
ALTER TYPE "public"."packet_dispatch_status" ADD VALUE IF NOT EXISTS 'complained';
