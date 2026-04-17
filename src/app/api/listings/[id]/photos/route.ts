import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/db";
import { listings, photos } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { uploadFile } from "@/lib/r2";
import { z } from "zod";
import { withSignedUrls } from "@/lib/photos";
import { v4 as uuidv4 } from "uuid";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  // Verify ownership
  const [listing] = await db
    .select({ agentId: listings.agentId })
    .from(listings)
    .where(eq(listings.id, id))
    .limit(1);

  if (!listing || listing.agentId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    const formData = await req.formData();
    const files = formData.getAll("photos") as File[];

    if (files.length === 0) {
      return NextResponse.json({ error: "No files provided" }, { status: 400 });
    }

    // Check existing photo count
    const existingPhotos = await db
      .select()
      .from(photos)
      .where(eq(photos.listingId, id));

    if (existingPhotos.length + files.length > 15) {
      return NextResponse.json(
        { error: "Maximum 15 photos per listing" },
        { status: 400 }
      );
    }

    const uploaded: Array<typeof photos.$inferSelect> = [];
    for (const file of files) {
      const buffer = Buffer.from(await file.arrayBuffer());
      const ext = file.name.split(".").pop() || "jpg";
      const key = `agents/${session.user.id}/listings/${id}/${uuidv4()}.${ext}`;

      const url = await uploadFile(buffer, key, file.type);

      const [newPhoto] = await db
        .insert(photos)
        .values({
          listingId: id,
          url,
          key,
          sortOrder: existingPhotos.length + uploaded.length,
        })
        .returning();

      uploaded.push(newPhoto);
    }

    return NextResponse.json(await withSignedUrls(uploaded), { status: 201 });
  } catch (error) {
    console.error("Photo upload error:", error);
    return NextResponse.json(
      { error: "Failed to upload photos" },
      { status: 500 }
    );
  }
}

const reorderSchema = z.object({
  order: z.array(z.string().uuid()),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  // Verify ownership
  const [listing] = await db
    .select({ agentId: listings.agentId })
    .from(listings)
    .where(eq(listings.id, id))
    .limit(1);

  if (!listing || listing.agentId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    const body = await req.json();
    const { order } = reorderSchema.parse(body);

    // Update each photo's sortOrder
    await Promise.all(
      order.map((photoId, index) =>
        db
          .update(photos)
          .set({ sortOrder: index })
          .where(and(eq(photos.id, photoId), eq(photos.listingId, id)))
      )
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0].message },
        { status: 400 }
      );
    }
    console.error("Photo reorder error:", error);
    return NextResponse.json(
      { error: "Failed to reorder photos" },
      { status: 500 }
    );
  }
}
