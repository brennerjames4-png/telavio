import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, desc, gt, isNull, ne, or, sql } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import {
  leaseMessages,
  leaseTenants,
  leases,
  listings,
  tenants,
} from "@/db/schema";
import { ensureUtilityTransferRows } from "@/lib/leases";

// Israeli teudat zehut is 9 digits. We only sanity-check length + digit-ness;
// full check-digit validation lives in the Settings UI later.
const idNumberSchema = z
  .string()
  .regex(/^\d{9}$/, "Israeli ID must be 9 digits")
  .optional()
  .or(z.literal(""));

const tenantInputSchema = z.object({
  fullName: z.string().min(1),
  idNumber: idNumberSchema,
  phone: z.string().optional().or(z.literal("")),
  email: z.string().email().optional().or(z.literal("")),
});

const createLeaseSchema = z.object({
  listingId: z.string().uuid(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .or(z.literal("")),
  monthlyRent: z.number().int().positive().optional(),
  notes: z.string().optional().or(z.literal("")),
  status: z.enum(["draft", "active"]).default("active"),
  tenants: z.array(tenantInputSchema).min(1),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rows = await db
    .select({
      id: leases.id,
      listingId: leases.listingId,
      status: leases.status,
      startDate: leases.startDate,
      endDate: leases.endDate,
      monthlyRent: leases.monthlyRent,
      createdAt: leases.createdAt,
      agentLastReadAt: leases.agentLastReadAt,
      listingTitle: listings.title,
      listingAddress: listings.address,
    })
    .from(leases)
    .innerJoin(listings, eq(listings.id, leases.listingId))
    .where(eq(leases.agentId, session.user.id))
    .orderBy(desc(leases.createdAt));

  if (rows.length === 0) return NextResponse.json([]);

  // Count unread messages per lease in a single aggregate query. A message
  // is unread for the agent if sender_role != 'agent' AND created_at is after
  // the agent's last-read watermark (or there's no watermark yet).
  const leaseIds = rows.map((r) => r.id);
  const unreadAgg = await db
    .select({
      leaseId: leaseMessages.leaseId,
      unread: sql<number>`count(*)::int`,
    })
    .from(leaseMessages)
    .innerJoin(leases, eq(leases.id, leaseMessages.leaseId))
    .where(
      and(
        sql`${leaseMessages.leaseId} = ANY(${sql.raw(
          `ARRAY[${leaseIds.map((x) => `'${x}'`).join(",")}]::uuid[]`
        )})`,
        ne(leaseMessages.senderRole, "agent"),
        or(
          isNull(leases.agentLastReadAt),
          gt(leaseMessages.createdAt, leases.agentLastReadAt)
        )
      )
    )
    .groupBy(leaseMessages.leaseId);

  const unreadMap = new Map<string, number>(
    unreadAgg.map((r) => [r.leaseId, r.unread])
  );

  return NextResponse.json(
    rows.map((r) => ({ ...r, unreadCount: unreadMap.get(r.id) ?? 0 }))
  );
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const agentId = session.user.id;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = createLeaseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", issues: parsed.error.issues },
      { status: 400 }
    );
  }
  const input = parsed.data;

  // Verify the listing belongs to this agent.
  const [listing] = await db
    .select({ id: listings.id, agentId: listings.agentId })
    .from(listings)
    .where(eq(listings.id, input.listingId))
    .limit(1);

  if (!listing || listing.agentId !== agentId) {
    return NextResponse.json({ error: "Listing not found" }, { status: 404 });
  }

  // 1. Insert tenants (each lease gets its own tenant records — dedupe later if it becomes a pain)
  const tenantRows = await db
    .insert(tenants)
    .values(
      input.tenants.map((t) => ({
        agentId,
        fullName: t.fullName.trim(),
        idNumber: t.idNumber?.trim() || null,
        phone: t.phone?.trim() || null,
        email: t.email?.trim() || null,
      }))
    )
    .returning({ id: tenants.id });

  // 2. Insert the lease
  const [lease] = await db
    .insert(leases)
    .values({
      listingId: input.listingId,
      agentId,
      status: input.status,
      startDate: input.startDate,
      endDate: input.endDate || null,
      monthlyRent: input.monthlyRent ?? null,
      notes: input.notes?.trim() || null,
    })
    .returning();

  // 3. Link tenants to the lease; first one is primary
  await db.insert(leaseTenants).values(
    tenantRows.map((row, i) => ({
      leaseId: lease.id,
      tenantId: row.id,
      isPrimary: i === 0,
    }))
  );

  // 4. Seed the four utility-transfer rows
  await ensureUtilityTransferRows(lease.id);

  // 5. If the lease is active, mark the listing as rented
  if (input.status === "active") {
    await db
      .update(listings)
      .set({ status: "rented", updatedAt: new Date() })
      .where(eq(listings.id, input.listingId));
  }

  return NextResponse.json({ id: lease.id }, { status: 201 });
}
