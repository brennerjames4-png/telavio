/**
 * Landlord signs off on the transfer.
 * Same shape as the tenant sign endpoint but:
 *   - stores the signature in `landlord_signature_png` / `landlord_signed_at`
 *   - optionally also writes the landlord's name / ID / phone to
 *     listing_utilities.current_payer_* so the PDFs reflect what the landlord
 *     actually entered (corrects anything the agent typed wrong on setup)
 *
 * Status is unchanged by the landlord signing — we only bump from pending →
 * form_generated if the tenant signed first. Otherwise the status machine
 * tracks the agent's submission milestones.
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { leases, listingUtilities, utilityTransfers } from "@/db/schema";

const signSchema = z.object({
  signaturePng: z.string().min(32),
  landlord: z
    .object({
      fullName: z.string().min(1).optional(),
      idNumber: z
        .string()
        .regex(/^\d{9}$/, "Israeli ID must be 9 digits")
        .optional()
        .or(z.literal("")),
      phone: z.string().optional().or(z.literal("")),
      email: z.string().email().optional().or(z.literal("")),
    })
    .optional(),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = signSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const [lease] = await db
    .select({ id: leases.id, listingId: leases.listingId })
    .from(leases)
    .where(eq(leases.landlordAccessToken, token))
    .limit(1);
  if (!lease) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const now = new Date();
  const { signaturePng, landlord } = parsed.data;

  // 1. Stamp the signature on every transfer row for this lease.
  await db
    .update(utilityTransfers)
    .set({
      landlordSignaturePng: signaturePng,
      landlordSignedAt: now,
      // Only advance pending → form_generated here. Don't touch later states.
      updatedAt: now,
    })
    .where(eq(utilityTransfers.leaseId, lease.id));

  // If the tenant has already signed, we can say "form ready" now that both
  // signatures are present. Otherwise leave the status alone.
  await db
    .update(utilityTransfers)
    .set({ status: "form_generated", updatedAt: now })
    .where(
      and(
        eq(utilityTransfers.leaseId, lease.id),
        inArray(utilityTransfers.status, ["pending"])
      )
    );

  // 2. Update listing_utilities with the landlord's own details if provided.
  if (
    landlord &&
    (landlord.fullName ||
      landlord.idNumber ||
      landlord.phone ||
      landlord.email)
  ) {
    await db
      .insert(listingUtilities)
      .values({
        listingId: lease.listingId,
        currentPayerName: landlord.fullName ?? null,
        currentPayerIdNumber: landlord.idNumber || null,
        currentPayerPhone: landlord.phone || null,
        currentPayerEmail: landlord.email || null,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: listingUtilities.listingId,
        set: {
          ...(landlord.fullName
            ? { currentPayerName: landlord.fullName }
            : {}),
          ...(landlord.idNumber
            ? { currentPayerIdNumber: landlord.idNumber }
            : {}),
          ...(landlord.phone ? { currentPayerPhone: landlord.phone } : {}),
          ...(landlord.email ? { currentPayerEmail: landlord.email } : {}),
          updatedAt: now,
        },
      });
  }

  return NextResponse.json({ ok: true, signedAt: now });
}
