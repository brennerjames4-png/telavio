import { NextResponse } from "next/server";
import { db } from "@/db";
import { agents, listings, photos } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { withSignedUrls } from "@/lib/photos";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  const [agent] = await db
    .select({
      id: agents.id,
      name: agents.name,
      slug: agents.slug,
      phone: agents.phone,
      logoUrl: agents.logoUrl,
      brandColor: agents.brandColor,
    })
    .from(agents)
    .where(eq(agents.slug, slug))
    .limit(1);

  if (!agent) {
    return NextResponse.json({ error: "Agent not found" }, { status: 404 });
  }

  const agentListings = await db
    .select()
    .from(listings)
    .where(
      and(eq(listings.agentId, agent.id), eq(listings.status, "active"))
    );

  const listingsWithPhotos = await Promise.all(
    agentListings.map(async (listing) => {
      const listingPhotos = await db
        .select()
        .from(photos)
        .where(eq(photos.listingId, listing.id))
        .orderBy(photos.sortOrder);
      return { ...listing, photos: await withSignedUrls(listingPhotos) };
    })
  );

  return NextResponse.json({
    agent,
    listings: listingsWithPhotos,
  });
}
