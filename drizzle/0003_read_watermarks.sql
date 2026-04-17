-- Per-role last-read timestamps on leases. Used to compute unread message
-- counts for the agent dashboard and the tenant/landlord portals. Nullable —
-- a null watermark means "never read" and every message in the thread counts
-- as unread.

ALTER TABLE "leases" ADD COLUMN "agent_last_read_at" timestamp;--> statement-breakpoint
ALTER TABLE "leases" ADD COLUMN "tenant_last_read_at" timestamp;--> statement-breakpoint
ALTER TABLE "leases" ADD COLUMN "landlord_last_read_at" timestamp;
