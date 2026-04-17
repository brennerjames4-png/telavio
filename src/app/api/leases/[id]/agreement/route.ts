/**
 * Lease-agreement document CRUD for the owning agent.
 *   GET    → presigned read URL + metadata (or 204 if none uploaded)
 *   POST   → multipart upload, replaces any previous agreement
 *   DELETE → remove the stored file + clear the DB columns
 *
 * Collected once per lease and reused across every utility-provider
 * submission (Tel Aviv arnona and Mei Avivim both mandate this document).
 */

import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";
import { auth } from "@/auth";
import { db } from "@/db";
import { leases } from "@/db/schema";
import { deleteFile, getPresignedUrl, uploadFile } from "@/lib/r2";

export const runtime = "nodejs";

const MAX_BYTES = 20 * 1024 * 1024; // leases can be long scanned PDFs
const ALLOWED_MIME = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/heic",
  "image/heif",
]);

async function authedLease(id: string, agentId: string) {
  const [row] = await db
    .select({
      id: leases.id,
      agreementKey: leases.leaseAgreementKey,
      agreementName: leases.leaseAgreementName,
      agreementMime: leases.leaseAgreementMime,
      agreementSize: leases.leaseAgreementSize,
      agreementUploadedAt: leases.leaseAgreementUploadedAt,
    })
    .from(leases)
    .where(and(eq(leases.id, id), eq(leases.agentId, agentId)))
    .limit(1);
  return row;
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const row = await authedLease(id, session.user.id);
  if (!row) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (!row.agreementKey) {
    return NextResponse.json({ agreement: null });
  }
  return NextResponse.json({
    agreement: {
      url: await getPresignedUrl(row.agreementKey),
      name: row.agreementName,
      mime: row.agreementMime,
      size: row.agreementSize,
      uploadedAt: row.agreementUploadedAt,
    },
  });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const existing = await authedLease(id, session.user.id);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Invalid multipart form" }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json(
      { error: "No file provided" },
      { status: 400 }
    );
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "Lease agreement is too large (20 MB max)" },
      { status: 400 }
    );
  }
  if (!ALLOWED_MIME.has(file.type)) {
    return NextResponse.json(
      { error: `Unsupported file type: ${file.type}` },
      { status: 400 }
    );
  }

  // Upload the new file first. Only after success do we delete the old one
  // and update the DB — if R2 is flaky we'd rather leave the previous file
  // in place than leave the lease with an unresolvable key.
  const extMatch = /\.[a-zA-Z0-9]{1,5}$/.exec(file.name);
  const ext = extMatch ? extMatch[0] : "";
  const key = `lease-agreements/${id}/${uuidv4()}${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  await uploadFile(buffer, key, file.type);

  const now = new Date();
  await db
    .update(leases)
    .set({
      leaseAgreementKey: key,
      leaseAgreementName: file.name,
      leaseAgreementMime: file.type,
      leaseAgreementSize: file.size,
      leaseAgreementUploadedAt: now,
      updatedAt: now,
    })
    .where(eq(leases.id, id));

  if (existing.agreementKey) {
    // Don't block the response on cleanup — if it fails the old file just
    // becomes orphaned; we can garbage-collect later.
    deleteFile(existing.agreementKey).catch(() => {});
  }

  return NextResponse.json({
    agreement: {
      url: await getPresignedUrl(key),
      name: file.name,
      mime: file.type,
      size: file.size,
      uploadedAt: now,
    },
  });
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
  const existing = await authedLease(id, session.user.id);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (!existing.agreementKey) {
    return NextResponse.json({ ok: true });
  }
  await db
    .update(leases)
    .set({
      leaseAgreementKey: null,
      leaseAgreementName: null,
      leaseAgreementMime: null,
      leaseAgreementSize: null,
      leaseAgreementUploadedAt: null,
      updatedAt: new Date(),
    })
    .where(eq(leases.id, id));
  deleteFile(existing.agreementKey).catch(() => {});
  return NextResponse.json({ ok: true });
}
