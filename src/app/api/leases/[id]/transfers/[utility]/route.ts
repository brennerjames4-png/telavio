import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import { leases, utilityTransfers } from "@/db/schema";

const UTILITY_SLUGS = ["electricity", "water", "gas", "arnona"] as const;

const patchSchema = z.object({
  status: z
    .enum(["pending", "form_generated", "submitted", "confirmed", "failed"])
    .optional(),
  handoverMeterReading: z.string().nullable().optional(),
  handoverDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  notes: z.string().nullable().optional(),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string; utility: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id, utility } = await params;

  if (!UTILITY_SLUGS.includes(utility as (typeof UTILITY_SLUGS)[number])) {
    return NextResponse.json({ error: "Invalid utility" }, { status: 400 });
  }
  const utilityTyped = utility as (typeof UTILITY_SLUGS)[number];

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

  // Check the lease belongs to this agent.
  const [lease] = await db
    .select({ id: leases.id })
    .from(leases)
    .where(and(eq(leases.id, id), eq(leases.agentId, session.user.id)))
    .limit(1);
  if (!lease) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const update = parsed.data;
  const setClause: Record<string, unknown> = {
    ...update,
    updatedAt: new Date(),
  };
  // Maintain the timestamps alongside the status transitions.
  if (update.status === "submitted") setClause.submittedAt = new Date();
  if (update.status === "confirmed") setClause.confirmedAt = new Date();

  await db
    .update(utilityTransfers)
    .set(setClause)
    .where(
      and(
        eq(utilityTransfers.leaseId, id),
        eq(utilityTransfers.utility, utilityTyped)
      )
    );

  return NextResponse.json({ ok: true });
}
