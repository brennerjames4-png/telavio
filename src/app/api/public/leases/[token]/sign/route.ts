/**
 * Tenant-facing "sign everything" endpoint.
 * The tenant draws a signature once in the portal; we copy it to all four
 * utility_transfer rows along with any per-utility meter readings they filled
 * in, and flip status → form_generated on any that were still pending.
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { leases, utilityTransfers } from "@/db/schema";

const signSchema = z.object({
  // Accept either a "data:image/png;base64,..." URL or raw base64.
  signaturePng: z.string().min(32),
  meters: z
    .object({
      electricity: z.string().nullable().optional(),
      water: z.string().nullable().optional(),
      gas: z.string().nullable().optional(),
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

  // Resolve the lease from the token.
  const [lease] = await db
    .select({ id: leases.id })
    .from(leases)
    .where(eq(leases.tenantAccessToken, token))
    .limit(1);
  if (!lease) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const now = new Date();
  const { signaturePng, meters } = parsed.data;

  // 1. Apply the signature to every transfer row for this lease.
  //    We intentionally set status to form_generated (not "submitted") because
  //    the agent still needs to forward the signed PDF to each provider.
  await db
    .update(utilityTransfers)
    .set({
      tenantSignaturePng: signaturePng,
      tenantSignedAt: now,
      status: "form_generated",
      updatedAt: now,
    })
    .where(
      and(
        eq(utilityTransfers.leaseId, lease.id),
        // Don't downgrade anything already past form_generated.
        inArray(utilityTransfers.status, ["pending", "form_generated"])
      )
    );

  // Also stamp signature on any transfers further along (submitted/confirmed/failed)
  // without touching their status.
  await db
    .update(utilityTransfers)
    .set({
      tenantSignaturePng: signaturePng,
      tenantSignedAt: now,
      updatedAt: now,
    })
    .where(
      and(
        eq(utilityTransfers.leaseId, lease.id),
        inArray(utilityTransfers.status, ["submitted", "confirmed", "failed"])
      )
    );

  // 2. Apply per-utility meter readings if provided.
  if (meters) {
    const perUtility: { utility: "electricity" | "water" | "gas"; value: string | null | undefined }[] =
      [
        { utility: "electricity", value: meters.electricity },
        { utility: "water", value: meters.water },
        { utility: "gas", value: meters.gas },
      ];
    for (const { utility, value } of perUtility) {
      if (value == null) continue;
      await db
        .update(utilityTransfers)
        .set({
          handoverMeterReading: value || null,
          handoverDate: now.toISOString().slice(0, 10),
          updatedAt: now,
        })
        .where(
          and(
            eq(utilityTransfers.leaseId, lease.id),
            eq(utilityTransfers.utility, utility)
          )
        );
    }
  }

  return NextResponse.json({ ok: true, signedAt: now });
}
