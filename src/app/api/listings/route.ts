import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/db";
import { listings, photos } from "@/db/schema";
import { eq, and, desc } from "drizzle-orm";
import { withSignedUrls } from "@/lib/photos";

const createListingSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  type: z.enum(["rent", "sale"]),
  price: z.number().int().positive(),
  address: z.string().min(1),
  neighborhood: z.string().optional(),
  latitude: z.string(),
  longitude: z.string(),
  rooms: z.string().optional(),
  sizeSquareMeters: z.number().int().optional(),
  floor: z.number().int().optional(),
  totalFloors: z.number().int().optional(),
  hasElevator: z.boolean().optional(),
  hasParking: z.boolean().optional(),
  hasBalcony: z.boolean().optional(),
  hasMamad: z.boolean().optional(),
  isRenovated: z.boolean().optional(),
  yearBuilt: z.number().int().optional(),
  availableFrom: z.string().optional(),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const agentListings = await db
    .select()
    .from(listings)
    .where(eq(listings.agentId, session.user.id))
    .orderBy(desc(listings.createdAt));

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

  return NextResponse.json(listingsWithPhotos);
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const data = createListingSchema.parse(body);

    const [listing] = await db
      .insert(listings)
      .values({
        agentId: session.user.id,
        title: data.title,
        description: data.description,
        type: data.type,
        price: data.price,
        address: data.address,
        neighborhood: data.neighborhood,
        latitude: data.latitude,
        longitude: data.longitude,
        rooms: data.rooms,
        sizeSquareMeters: data.sizeSquareMeters,
        floor: data.floor,
        totalFloors: data.totalFloors,
        hasElevator: data.hasElevator,
        hasParking: data.hasParking,
        hasBalcony: data.hasBalcony,
        hasMamad: data.hasMamad,
        isRenovated: data.isRenovated,
        yearBuilt: data.yearBuilt,
        availableFrom: data.availableFrom
          ? new Date(data.availableFrom)
          : undefined,
      })
      .returning();

    return NextResponse.json(listing, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0].message },
        { status: 400 }
      );
    }
    console.error("Create listing error:", error);
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    );
  }
}
