-- Portal-submission support: packet_dispatches now records whether the
-- delivery went via email (Resend) or via a Playwright driver running the
-- provider's actual online form. Confirmation reference + screenshot key
-- come from the portal's success page.

CREATE TYPE "public"."packet_dispatch_channel" AS ENUM('email', 'portal');--> statement-breakpoint

ALTER TABLE "packet_dispatches" ADD COLUMN "channel" "packet_dispatch_channel" DEFAULT 'email' NOT NULL;--> statement-breakpoint
ALTER TABLE "packet_dispatches" ADD COLUMN "confirmation_reference" text;--> statement-breakpoint
ALTER TABLE "packet_dispatches" ADD COLUMN "confirmation_screenshot_key" text;
