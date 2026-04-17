/**
 * Tenant side of the shared lease thread.
 * Gated by the lease.tenant_access_token UUID.
 */

import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  leaseMessages,
  leaseTenants,
  leases,
  tenants,
} from "@/db/schema";
import { parseMessageInput, persistMessage } from "@/lib/lease-messages";
import { withAttachmentUrls } from "@/lib/message-attachments";

export const runtime = "nodejs";

async function resolveLeaseByTenantToken(token: string) {
  const [row] = await db
    .select({ id: leases.id })
    .from(leases)
    .where(eq(leases.tenantAccessToken, token))
    .limit(1);
  return row;
}

async function primaryTenantName(leaseId: string): Promise<string> {
  const rows = await db
    .select({
      fullName: tenants.fullName,
      isPrimary: leaseTenants.isPrimary,
    })
    .from(leaseTenants)
    .innerJoin(tenants, eq(tenants.id, leaseTenants.tenantId))
    .where(eq(leaseTenants.leaseId, leaseId));
  const primary = rows.find((r) => r.isPrimary) ?? rows[0];
  return primary?.fullName ?? "Tenant";
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const lease = await resolveLeaseByTenantToken(token);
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
    .set({ tenantLastReadAt: new Date() })
    .where(eq(leases.id, lease.id));
  return NextResponse.json(await withAttachmentUrls(rows));
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const lease = await resolveLeaseByTenantToken(token);
  if (!lease) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const parsed = await parseMessageInput(req);
  if ("error" in parsed) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const senderName = await primaryTenantName(lease.id);
  const row = await persistMessage({
    leaseId: lease.id,
    senderRole: "tenant",
    senderName,
    input: parsed,
  });

  const [withUrl] = await withAttachmentUrls([row]);
  return NextResponse.json(withUrl, { status: 201 });
}
