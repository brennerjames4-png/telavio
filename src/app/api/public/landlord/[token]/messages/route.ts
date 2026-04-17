/**
 * Landlord side of the shared lease thread.
 * Gated by the lease.landlord_access_token UUID.
 */

import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { leaseMessages, leases, listingUtilities } from "@/db/schema";
import { parseMessageInput, persistMessage } from "@/lib/lease-messages";
import { withAttachmentUrls } from "@/lib/message-attachments";

export const runtime = "nodejs";

async function resolveLeaseByLandlordToken(token: string) {
  const [row] = await db
    .select({ id: leases.id, listingId: leases.listingId })
    .from(leases)
    .where(eq(leases.landlordAccessToken, token))
    .limit(1);
  return row;
}

async function landlordDisplayName(listingId: string): Promise<string> {
  const [row] = await db
    .select({ name: listingUtilities.currentPayerName })
    .from(listingUtilities)
    .where(eq(listingUtilities.listingId, listingId))
    .limit(1);
  return row?.name?.trim() || "Landlord";
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const lease = await resolveLeaseByLandlordToken(token);
  if (!lease) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const rows = await db
    .select()
    .from(leaseMessages)
    .where(eq(leaseMessages.leaseId, lease.id))
    .orderBy(asc(leaseMessages.createdAt));
  await db
    .update(leases)
    .set({ landlordLastReadAt: new Date() })
    .where(eq(leases.id, lease.id));
  return NextResponse.json(await withAttachmentUrls(rows));
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const lease = await resolveLeaseByLandlordToken(token);
  if (!lease) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const parsed = await parseMessageInput(req);
  if ("error" in parsed) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const senderName = await landlordDisplayName(lease.listingId);
  const row = await persistMessage({
    leaseId: lease.id,
    senderRole: "landlord",
    senderName,
    input: parsed,
  });

  const [withUrl] = await withAttachmentUrls([row]);
  return NextResponse.json(withUrl, { status: 201 });
}
