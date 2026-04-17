import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/db";
import { agents } from "@/db/schema";
import { eq } from "drizzle-orm";
import { uploadFile, deleteFile, getPresignedUrl } from "@/lib/r2";
import { v4 as uuid } from "uuid";

const MAX_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("photo") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No photo provided" }, { status: 400 });
    }

    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: "Invalid file type. Use JPG, PNG, or WebP" },
        { status: 400 }
      );
    }

    if (file.size > MAX_SIZE) {
      return NextResponse.json(
        { error: "File too large. Maximum 5MB" },
        { status: 400 }
      );
    }

    // Get current logo key to delete old file
    const [current] = await db
      .select({ logoKey: agents.logoKey })
      .from(agents)
      .where(eq(agents.id, session.user.id))
      .limit(1);

    if (current?.logoKey) {
      try {
        await deleteFile(current.logoKey);
      } catch {
        // Old file may not exist, continue
      }
    }

    // Upload new file
    const ext = file.type.split("/")[1] === "jpeg" ? "jpg" : file.type.split("/")[1];
    const key = `agents/${session.user.id}/profile/${uuid()}.${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    await uploadFile(buffer, key, file.type);

    // Update DB
    await db
      .update(agents)
      .set({ logoKey: key })
      .where(eq(agents.id, session.user.id));

    // Return presigned URL
    const logoUrl = await getPresignedUrl(key);
    return NextResponse.json({ logoUrl });
  } catch (error) {
    console.error("Photo upload error:", error);
    return NextResponse.json(
      { error: "Upload failed" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [current] = await db
      .select({ logoKey: agents.logoKey })
      .from(agents)
      .where(eq(agents.id, session.user.id))
      .limit(1);

    if (current?.logoKey) {
      try {
        await deleteFile(current.logoKey);
      } catch {
        // Continue even if B2 delete fails
      }
    }

    await db
      .update(agents)
      .set({ logoKey: null })
      .where(eq(agents.id, session.user.id));

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Photo delete error:", error);
    return NextResponse.json(
      { error: "Delete failed" },
      { status: 500 }
    );
  }
}
