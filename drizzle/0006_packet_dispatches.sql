-- Audit log for "Send packet" dispatches: every email we fire out on the
-- agent's behalf gets a row here. Stores the full subject + body for re-send,
-- and a provider message id (from Resend or whatever ESP is configured) so
-- future status callbacks can be stitched back to the right dispatch.

CREATE TYPE "public"."packet_dispatch_status" AS ENUM('sent', 'failed');--> statement-breakpoint

CREATE TABLE "packet_dispatches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lease_id" uuid NOT NULL,
	"utility" "utility_type" NOT NULL,
	"to_email" text NOT NULL,
	"subject" text NOT NULL,
	"body" text NOT NULL,
	"attachment_count" integer DEFAULT 0 NOT NULL,
	"attachment_total_bytes" integer DEFAULT 0 NOT NULL,
	"status" "packet_dispatch_status" NOT NULL,
	"provider_message_id" text,
	"error_message" text,
	"sent_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint

ALTER TABLE "packet_dispatches" ADD CONSTRAINT "packet_dispatches_lease_id_leases_id_fk" FOREIGN KEY ("lease_id") REFERENCES "public"."leases"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint

CREATE INDEX "packet_dispatches_lease_idx" ON "packet_dispatches" USING btree ("lease_id","sent_at");
