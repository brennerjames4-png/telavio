import { Metadata } from "next";
import { db } from "@/db";
import { agents, listings, photos } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { getPresignedUrl } from "@/lib/r2";

type Props = {
  params: Promise<{ slug: string; listingId: string }>;
  children: React.ReactNode;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, listingId } = await params;

  try {
    const [agent] = await db
      .select({ name: agents.name, slug: agents.slug })
      .from(agents)
      .where(eq(agents.slug, slug))
      .limit(1);

    if (!agent) return { title: "Listing Not Found — TelAvio" };

    const [listing] = await db
      .select({
        title: listings.title,
        address: listings.address,
        price: listings.price,
        type: listings.type,
        rooms: listings.rooms,
        sizeSquareMeters: listings.sizeSquareMeters,
        agentId: listings.agentId,
      })
      .from(listings)
      .where(and(eq(listings.id, listingId), eq(listings.status, "active")))
      .limit(1);

    if (!listing) return { title: "Listing Not Found — TelAvio" };

    // Get first photo for OG image
    const [firstPhoto] = await db
      .select({ key: photos.key })
      .from(photos)
      .where(eq(photos.listingId, listingId))
      .orderBy(photos.sortOrder)
      .limit(1);

    let ogImage: string | undefined;
    if (firstPhoto) {
      ogImage = await getPresignedUrl(firstPhoto.key, 604800);
    }

    const priceStr =
      listing.type === "rent"
        ? `\u20AA${listing.price.toLocaleString()}/mo`
        : `\u20AA${listing.price.toLocaleString()}`;

    const title = `${priceStr} — ${listing.address}`;
    const description = [
      listing.type === "rent" ? "For Rent" : "For Sale",
      listing.rooms ? `${listing.rooms} rooms` : null,
      listing.sizeSquareMeters ? `${listing.sizeSquareMeters}m\u00B2` : null,
      `by ${agent.name} (Verified Agent)`,
    ]
      .filter(Boolean)
      .join(" \u00B7 ");

    return {
      title: `${title} — TelAvio`,
      description,
      openGraph: {
        title,
        description,
        type: "website",
        ...(ogImage ? { images: [{ url: ogImage, width: 1200, height: 630 }] } : {}),
      },
      twitter: {
        card: ogImage ? "summary_large_image" : "summary",
        title,
        description,
        ...(ogImage ? { images: [ogImage] } : {}),
      },
    };
  } catch {
    return { title: "TelAvio — Verified Real Estate" };
  }
}

export default function ListingLayout({ children }: Props) {
  return <>{children}</>;
}
