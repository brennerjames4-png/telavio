import { NextResponse } from "next/server";
import { db } from "@/db";
import { agents, listings, photos } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { getPresignedUrl } from "@/lib/r2";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string; listingId: string }> }
) {
  const { slug, listingId } = await params;

  // Get agent
  const [agent] = await db
    .select({
      id: agents.id,
      name: agents.name,
      slug: agents.slug,
      phone: agents.phone,
      logoKey: agents.logoKey,
      licenseNumber: agents.licenseNumber,
    })
    .from(agents)
    .where(eq(agents.slug, slug))
    .limit(1);

  if (!agent) {
    return NextResponse.json({ error: "Agent not found" }, { status: 404 });
  }

  // Get listing (must belong to this agent and be active)
  const [listing] = await db
    .select()
    .from(listings)
    .where(
      and(
        eq(listings.id, listingId),
        eq(listings.agentId, agent.id),
        eq(listings.status, "active")
      )
    )
    .limit(1);

  if (!listing) {
    return NextResponse.json({ error: "Listing not found" }, { status: 404 });
  }

  // Get photos
  const listingPhotos = await db
    .select()
    .from(photos)
    .where(eq(photos.listingId, listingId))
    .orderBy(photos.sortOrder);

  // Sign photo URLs
  const signedPhotos = await Promise.all(
    listingPhotos.map(async (p) => ({
      ...p,
      url: await getPresignedUrl(p.key, 604800),
    }))
  );

  // Sign agent logo
  let logoUrl: string | null = null;
  if (agent.logoKey) {
    logoUrl = await getPresignedUrl(agent.logoKey);
  }

  return NextResponse.json({
    agent: {
      id: agent.id,
      name: agent.name,
      slug: agent.slug,
      phone: agent.phone,
      licenseNumber: agent.licenseNumber,
      logoUrl,
    },
    listing: {
      ...listing,
      photos: signedPhotos,
    },
  });
}
