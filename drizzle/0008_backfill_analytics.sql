-- Back-fill: page_views + interactions tables were declared in schema.ts
-- but never landed in the database. This is pre-existing drift (pre-dates
-- the utility-transfer work) that's been surfacing as NeonDbError every
-- time the dashboard analytics widget loads. Adds the two tables so
-- /api/analytics/summary returns zeros instead of crashing.

CREATE TYPE "public"."page_type" AS ENUM('agent_map', 'listing_detail');--> statement-breakpoint
CREATE TYPE "public"."interaction_type" AS ENUM('whatsapp_click', 'phone_click', 'share', 'favorite', 'listing_click');--> statement-breakpoint
CREATE TYPE "public"."device_type" AS ENUM('mobile', 'desktop', 'tablet');--> statement-breakpoint

CREATE TABLE "page_views" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"listing_id" uuid,
	"page_type" "page_type" NOT NULL,
	"source" varchar(200),
	"device_type" "device_type",
	"timestamp" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint

CREATE TABLE "interactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" uuid NOT NULL,
	"listing_id" uuid,
	"type" "interaction_type" NOT NULL,
	"timestamp" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint

ALTER TABLE "page_views" ADD CONSTRAINT "page_views_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "page_views" ADD CONSTRAINT "page_views_listing_id_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listings"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interactions" ADD CONSTRAINT "interactions_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interactions" ADD CONSTRAINT "interactions_listing_id_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listings"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint

CREATE INDEX "page_views_agent_ts_idx" ON "page_views" USING btree ("agent_id","timestamp");--> statement-breakpoint
CREATE INDEX "page_views_listing_ts_idx" ON "page_views" USING btree ("listing_id","timestamp");--> statement-breakpoint
CREATE INDEX "interactions_agent_type_ts_idx" ON "interactions" USING btree ("agent_id","type","timestamp");
