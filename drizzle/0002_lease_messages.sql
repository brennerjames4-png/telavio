-- 3-party messaging thread: one shared thread per lease for agent + tenant +
-- landlord to coordinate handover, meter readings, provider responses, etc.

CREATE TYPE "public"."participant_role" AS ENUM('agent', 'tenant', 'landlord');--> statement-breakpoint

CREATE TABLE "lease_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lease_id" uuid NOT NULL,
	"sender_role" "participant_role" NOT NULL,
	"sender_name" text NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint

ALTER TABLE "lease_messages" ADD CONSTRAINT "lease_messages_lease_id_leases_id_fk" FOREIGN KEY ("lease_id") REFERENCES "public"."leases"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint

CREATE INDEX "lease_messages_lease_ts_idx" ON "lease_messages" USING btree ("lease_id","created_at");
