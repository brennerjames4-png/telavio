import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { auth } from "@/auth";
import { db } from "@/db";
import { agents } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getPresignedUrl } from "@/lib/r2";

const updateProfileSchema = z.object({
  name: z.string().min(2).optional(),
  phone: z.string().optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(6).optional(),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [agent] = await db
    .select({
      id: agents.id,
      name: agents.name,
      email: agents.email,
      slug: agents.slug,
      phone: agents.phone,
      logoKey: agents.logoKey,
    })
    .from(agents)
    .where(eq(agents.id, session.user.id))
    .limit(1);

  if (!agent) {
    return NextResponse.json({ error: "Agent not found" }, { status: 404 });
  }

  let logoUrl: string | null = null;
  if (agent.logoKey) {
    logoUrl = await getPresignedUrl(agent.logoKey);
  }

  return NextResponse.json({ ...agent, logoUrl, logoKey: undefined });
}

export async function PUT(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const data = updateProfileSchema.parse(body);

    const updateData: Record<string, unknown> = {};

    if (data.name) updateData.name = data.name;
    if (data.phone !== undefined) updateData.phone = data.phone;

    // Handle password change
    if (data.newPassword) {
      if (!data.currentPassword) {
        return NextResponse.json(
          { error: "Current password is required" },
          { status: 400 }
        );
      }

      const [agent] = await db
        .select({ passwordHash: agents.passwordHash })
        .from(agents)
        .where(eq(agents.id, session.user.id))
        .limit(1);

      const isValid = await bcrypt.compare(
        data.currentPassword,
        agent.passwordHash
      );
      if (!isValid) {
        return NextResponse.json(
          { error: "Current password is incorrect" },
          { status: 400 }
        );
      }

      updateData.passwordHash = await bcrypt.hash(data.newPassword, 12);
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ error: "No data to update" }, { status: 400 });
    }

    const [updated] = await db
      .update(agents)
      .set(updateData)
      .where(eq(agents.id, session.user.id))
      .returning({
        id: agents.id,
        name: agents.name,
        email: agents.email,
        slug: agents.slug,
        phone: agents.phone,
      });

    return NextResponse.json(updated);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0].message },
        { status: 400 }
      );
    }
    console.error("Update profile error:", error);
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    );
  }
}
