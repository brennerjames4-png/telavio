-- Optional single attachment per message. Image types render inline in the
-- thread; anything else renders as a download link. The body column remains
-- required — an attachment is additive, not a replacement for text (the UI
-- inserts a synthetic "[attachment]" body if the sender provides no caption).

ALTER TABLE "lease_messages" ADD COLUMN "attachment_key" text;--> statement-breakpoint
ALTER TABLE "lease_messages" ADD COLUMN "attachment_mime" text;--> statement-breakpoint
ALTER TABLE "lease_messages" ADD COLUMN "attachment_name" text;--> statement-breakpoint
ALTER TABLE "lease_messages" ADD COLUMN "attachment_size" integer;
