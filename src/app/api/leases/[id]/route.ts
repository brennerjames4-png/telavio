import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import { leases, listings } from "@/db/schema";
import { loadLeaseBundle } from "@/lib/leases";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const bundle = await loadLeaseBundle(id, session.user.id);
  if (!bundle) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json(bundle);
}

const patchSchema = z.object({
  status: z.enum(["draft", "active", "ended", "cancelled"]).optional(),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  monthlyRent: z.number().int().positive().nullable().optional(),
  notes: z.string().nullable().optional(),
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

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  // Verify ownership before updating.
  const [existing] = await db
    .select({ id: leases.id, listingId: leases.listingId })
    .from(leases)
    .where(
      and(eq(leases.id, id), eq(leases.agentId, session.user.id))
    )
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const update = parsed.data;
  await db
    .update(leases)
    .set({
      ...update,
      updatedAt: new Date(),
    })
    .where(eq(leases.id, id));

  // If lease ended/cancelled, free the listing back to "active" so the agent
  // can re-list it. Activating a lease flips the listing to "rented".
  if (update.status === "ended" || update.status === "cancelled") {
    await db
      .update(listings)
      .set({ status: "active", updatedAt: new Date() })
      .where(eq(listings.id, existing.listingId));
  } else if (update.status === "active") {
    await db
      .update(listings)
      .set({ status: "rented", updatedAt: new Date() })
      .where(eq(listings.id, existing.listingId));
  }

  return NextResponse.json({ ok: true });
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

  const [existing] = await db
    .select({ id: leases.id, listingId: leases.listingId })
    .from(leases)
    .where(
      and(eq(leases.id, id), eq(leases.agentId, session.user.id))
    )
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await db.delete(leases).where(eq(leases.id, id));

  // Return the listing to active.
  await db
    .update(listings)
    .set({ status: "active", updatedAt: new Date() })
    .where(eq(listings.id, existing.listingId));

  return NextResponse.json({ ok: true });
}
