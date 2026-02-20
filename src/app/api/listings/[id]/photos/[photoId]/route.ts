import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/db";
import { listings, photos } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { deleteFile } from "@/lib/r2";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string; photoId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id, photoId } = await params;

  // Verify ownership
  const [listing] = await db
    .select({ agentId: listings.agentId })
    .from(listings)
    .where(eq(listings.id, id))
    .limit(1);

  if (!listing || listing.agentId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const [photo] = await db
    .select()
    .from(photos)
    .where(and(eq(photos.id, photoId), eq(photos.listingId, id)))
    .limit(1);

  if (!photo) {
    return NextResponse.json({ error: "Photo not found" }, { status: 404 });
  }

  try {
    await deleteFile(photo.key);
  } catch (err) {
    console.error("Failed to delete from R2:", err);
  }

  await db.delete(photos).where(eq(photos.id, photoId));

  return NextResponse.json({ success: true });
}
