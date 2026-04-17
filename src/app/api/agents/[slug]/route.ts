import { NextResponse } from "next/server";
import { db } from "@/db";
import { agents, listings, photos } from "@/db/schema";
import { eq, and, inArray } from "drizzle-orm";
import { getPresignedUrl } from "@/lib/r2";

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
      logoKey: agents.logoKey,
      licenseNumber: agents.licenseNumber,
    })
    .from(agents)
    .where(eq(agents.slug, slug))
    .limit(1);

  if (!agent) {
    return NextResponse.json({ error: "Agent not found" }, { status: 404 });
  }

  // Compute presigned URL for profile photo
  let logoUrl: string | null = null;
  if (agent.logoKey) {
    logoUrl = await getPresignedUrl(agent.logoKey);
  }

  const agentListings = await db
    .select()
    .from(listings)
    .where(
      and(eq(listings.agentId, agent.id), eq(listings.status, "active"))
    );

  // Fetch ALL photos in one query instead of N+1
  const listingIds = agentListings.map((l) => l.id);
  let allPhotos: (typeof photos.$inferSelect)[] = [];
  if (listingIds.length > 0) {
    allPhotos = await db
      .select()
      .from(photos)
      .where(inArray(photos.listingId, listingIds))
      .orderBy(photos.sortOrder);
  }

  // Batch generate presigned URLs — 10 concurrent at a time to avoid timeout
  const BATCH_SIZE = 10;
  const signedPhotos = [...allPhotos];
  for (let i = 0; i < signedPhotos.length; i += BATCH_SIZE) {
    const batch = signedPhotos.slice(i, i + BATCH_SIZE);
    const urls = await Promise.all(
      batch.map((p) => getPresignedUrl(p.key, 604800))
    );
    for (let j = 0; j < batch.length; j++) {
      signedPhotos[i + j] = { ...signedPhotos[i + j], url: urls[j] };
    }
  }

  // Group photos by listing ID
  const photosByListing = new Map<
    string,
    (typeof photos.$inferSelect)[]
  >();
  for (const photo of signedPhotos) {
    const arr = photosByListing.get(photo.listingId) || [];
    arr.push(photo);
    photosByListing.set(photo.listingId, arr);
  }

  const listingsWithPhotos = agentListings.map((listing) => ({
    ...listing,
    photos: photosByListing.get(listing.id) || [],
  }));

  return NextResponse.json({
    agent: {
      id: agent.id,
      name: agent.name,
      slug: agent.slug,
      phone: agent.phone,
      licenseNumber: agent.licenseNumber,
      logoUrl,
    },
    listings: listingsWithPhotos,
  });
}
