import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/db";
import { listings, photos } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { deleteFile } from "@/lib/r2";
import { withSignedUrls } from "@/lib/photos";

const updateListingSchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().optional(),
  type: z.enum(["rent", "sale"]).optional(),
  status: z.enum(["active", "rented", "sold", "inactive"]).optional(),
  price: z.number().int().positive().optional(),
  address: z.string().min(1).optional(),
  neighborhood: z.string().optional(),
  latitude: z.string().optional(),
  longitude: z.string().optional(),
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
  availableFrom: z.string().nullable().optional(),
});

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const [listing] = await db
    .select()
    .from(listings)
    .where(eq(listings.id, id))
    .limit(1);

  if (!listing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const listingPhotos = await db
    .select()
    .from(photos)
    .where(eq(photos.listingId, id))
    .orderBy(photos.sortOrder);

  return NextResponse.json({ ...listing, photos: await withSignedUrls(listingPhotos) });
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  // Verify ownership
  const [existing] = await db
    .select({ agentId: listings.agentId })
    .from(listings)
    .where(eq(listings.id, id))
    .limit(1);

  if (!existing || existing.agentId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    const body = await req.json();
    const data = updateListingSchema.parse(body);

    const updateData: Record<string, unknown> = { ...data, updatedAt: new Date() };
    if (data.availableFrom !== undefined) {
      updateData.availableFrom = data.availableFrom
        ? new Date(data.availableFrom)
        : null;
    }

    const [updated] = await db
      .update(listings)
      .set(updateData)
      .where(eq(listings.id, id))
      .returning();

    return NextResponse.json(updated);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0].message },
        { status: 400 }
      );
    }
    console.error("Update listing error:", error);
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  // Verify ownership
  const [existing] = await db
    .select({ agentId: listings.agentId })
    .from(listings)
    .where(eq(listings.id, id))
    .limit(1);

  if (!existing || existing.agentId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Delete photos from B2
  const listingPhotos = await db
    .select()
    .from(photos)
    .where(eq(photos.listingId, id));

  for (const photo of listingPhotos) {
    try {
      await deleteFile(photo.key);
    } catch (err) {
      console.error("Failed to delete photo from B2:", err);
    }
  }

  // Cascade will handle DB photo deletion
  await db.delete(listings).where(eq(listings.id, id));

  return NextResponse.json({ success: true });
}
