import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { pageViews, interactions } from "@/db/schema";

const pageViewSchema = z.object({
  event: z.literal("page_view"),
  agentId: z.string().uuid(),
  listingId: z.string().uuid().optional(),
  pageType: z.enum(["agent_map", "listing_detail"]),
  source: z.string().max(200).optional(),
  deviceType: z.enum(["mobile", "desktop", "tablet"]).optional(),
});

const interactionSchema = z.object({
  event: z.literal("interaction"),
  agentId: z.string().uuid(),
  listingId: z.string().uuid().optional(),
  type: z.enum([
    "whatsapp_click",
    "phone_click",
    "share",
    "favorite",
    "listing_click",
  ]),
});

const trackSchema = z.discriminatedUnion("event", [
  pageViewSchema,
  interactionSchema,
]);

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const data = trackSchema.parse(body);

    if (data.event === "page_view") {
      await db.insert(pageViews).values({
        agentId: data.agentId,
        listingId: data.listingId || null,
        pageType: data.pageType,
        source: data.source || null,
        deviceType: data.deviceType || null,
      });
    } else {
      await db.insert(interactions).values({
        agentId: data.agentId,
        listingId: data.listingId || null,
        type: data.type,
      });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid data" }, { status: 400 });
    }
    // Silently fail analytics — never block user experience
    console.error("Analytics track error:", error);
    return NextResponse.json({ ok: true });
  }
}
