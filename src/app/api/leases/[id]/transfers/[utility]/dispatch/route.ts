/**
 * Email the submission packet on the agent's behalf.
 *
 * Generates the same packet as the download endpoint but attaches every file
 * directly to an email. Writes a row to `packet_dispatches` so the agent
 * has a permanent record of what went where, and flips the transfer's
 * status to `submitted` if the send succeeded.
 *
 * No delivery-guarantees beyond what Resend gives us. A failed provider
 * message id does NOT advance the status — the agent sees the error
 * immediately in the UI and can retry.
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import { packetDispatches, utilityTransfers } from "@/db/schema";
import { loadLeaseBundle, type UtilityType } from "@/lib/leases";
import { buildSubmissionPacket } from "@/lib/submission-packet";
import { sendPacketEmail } from "@/lib/email";

const UTILITIES: UtilityType[] = ["electricity", "water", "gas", "arnona"];

export const runtime = "nodejs";

const dispatchSchema = z.object({
  toEmail: z.string().email(),
  subject: z.string().trim().min(1).max(300),
  body: z.string().trim().min(1).max(8000),
  /** Optional reply-to override. Defaults to the agent's email server-side. */
  replyTo: z.string().email().optional(),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string; utility: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id, utility } = await params;

  if (!UTILITIES.includes(utility as UtilityType)) {
    return NextResponse.json({ error: "Invalid utility" }, { status: 400 });
  }
  const utilityTyped = utility as UtilityType;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = dispatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const bundle = await loadLeaseBundle(id, session.user.id);
  if (!bundle) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const packet = await buildSubmissionPacket(bundle, utilityTyped);

  // Subject + body come from the client (agent can edit), but we enforce
  // attaching the packet's real files — the agent can't accidentally strip
  // the authorization letter.
  const attachments = packet.files.map((f) => ({
    filename: f.filename,
    content: f.content,
    contentType: f.contentType,
  }));
  const attachmentTotalBytes = attachments.reduce(
    (sum, a) => sum + a.content.byteLength,
    0
  );

  const result = await sendPacketEmail({
    to: parsed.data.toEmail,
    subject: parsed.data.subject,
    body: parsed.data.body,
    replyTo:
      parsed.data.replyTo ??
      (session.user.email ? session.user.email : undefined),
    attachments,
  });

  // Record the dispatch whether it succeeded or failed — agents need to see
  // the attempt either way.
  const [dispatch] = await db
    .insert(packetDispatches)
    .values({
      leaseId: id,
      utility: utilityTyped,
      toEmail: parsed.data.toEmail,
      subject: parsed.data.subject,
      body: parsed.data.body,
      attachmentCount: attachments.length,
      attachmentTotalBytes,
      status: result.ok ? "sent" : "failed",
      providerMessageId: result.providerId,
      errorMessage: result.error ?? null,
    })
    .returning();

  // Only advance the transfer's own status if the send actually succeeded.
  if (result.ok) {
    await db
      .update(utilityTransfers)
      .set({
        status: "submitted",
        submittedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(utilityTransfers.leaseId, id),
          eq(utilityTransfers.utility, utilityTyped)
        )
      );
  }

  return NextResponse.json(
    {
      ok: result.ok,
      dispatchId: dispatch.id,
      providerMessageId: result.providerId,
      error: result.error ?? null,
      attachmentCount: attachments.length,
      attachmentTotalBytes,
    },
    { status: result.ok ? 200 : 502 }
  );
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string; utility: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id, utility } = await params;

  if (!UTILITIES.includes(utility as UtilityType)) {
    return NextResponse.json({ error: "Invalid utility" }, { status: 400 });
  }

  // Verify the agent owns this lease before returning dispatch history.
  const bundle = await loadLeaseBundle(id, session.user.id);
  if (!bundle) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const rows = await db
    .select({
      id: packetDispatches.id,
      toEmail: packetDispatches.toEmail,
      subject: packetDispatches.subject,
      status: packetDispatches.status,
      errorMessage: packetDispatches.errorMessage,
      attachmentCount: packetDispatches.attachmentCount,
      attachmentTotalBytes: packetDispatches.attachmentTotalBytes,
      sentAt: packetDispatches.sentAt,
    })
    .from(packetDispatches)
    .where(
      and(
        eq(packetDispatches.leaseId, id),
        eq(packetDispatches.utility, utility as UtilityType)
      )
    )
    .orderBy(packetDispatches.sentAt);

  return NextResponse.json(rows);
}
