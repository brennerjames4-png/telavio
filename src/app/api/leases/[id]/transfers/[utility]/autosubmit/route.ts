/**
 * Auto-submit a transfer directly to the provider's portal (or email it for
 * gas) using a Playwright driver.
 *
 * Separate from /dispatch because:
 *   - /dispatch is for agent-authored emails to arbitrary recipients
 *   - /autosubmit picks the right channel for this utility and runs a driver
 *
 * On success: writes a packet_dispatches row with channel='portal' (or
 * 'email' for gas), stores the confirmation screenshot to R2, flips the
 * utility transfer's status to 'submitted'.
 */

import { NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { and, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import { packetDispatches, utilityTransfers } from "@/db/schema";
import { loadLeaseBundle, type UtilityType } from "@/lib/leases";
import { buildSubmissionPacket } from "@/lib/submission-packet";
import { driverFor } from "@/lib/providers";
import { sendPacketEmail } from "@/lib/email";
import { PROVIDER_EMAIL_TARGETS } from "@/lib/provider-directory";
import { uploadFile } from "@/lib/r2";

const UTILITIES: UtilityType[] = ["electricity", "water", "gas", "arnona"];

export const runtime = "nodejs";
// Playwright submissions can run 60s+ when the portal is slow; extend well
// past Next.js's default request timeout.
export const maxDuration = 180;

export async function POST(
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
  const utilityTyped = utility as UtilityType;

  const driver = driverFor(utilityTyped);
  if (!driver.available) {
    return NextResponse.json(
      {
        error: `${driver.label} auto-submission isn't implemented yet`,
        label: driver.label,
      },
      { status: 501 }
    );
  }

  const bundle = await loadLeaseBundle(id, session.user.id);
  if (!bundle) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const packet = await buildSubmissionPacket(bundle, utilityTyped);

  // Run the driver. For gas this returns quickly (it's an email shim); for
  // portal drivers it can take 30-90s.
  const result = await driver.submit({
    bundle,
    utility: utilityTyped,
    packet,
  });

  // ── If the driver says "email", dispatch via Resend now ──
  if (result.channel === "email" && result.ok) {
    const target = PROVIDER_EMAIL_TARGETS[utilityTyped]?.[0];
    if (!target) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "No provider email configured for this utility — use Send Packet modal instead",
        },
        { status: 400 }
      );
    }
    const attachments = packet.files.map((f) => ({
      filename: f.filename,
      content: f.content,
      contentType: f.contentType,
    }));
    const totalBytes = attachments.reduce(
      (s, a) => s + a.content.byteLength,
      0
    );
    const subject = `בקשה להעברת חשבון ${packet.utilityLabelHe} — ${bundle.listing.address}`;
    const body = [
      `שלום,`,
      `מצורפת בקשה להעברת חשבון ה${packet.utilityLabelHe} בנכס ${bundle.listing.address} על שם הדייר החדש, החל מ-${bundle.lease.startDate}.`,
      ``,
      `הרשאה חתומה דיגיטלית על ידי בעל החשבון היוצא והדייר הנכנס מצורפת.`,
      ``,
      `תודה,`,
      bundle.agent.name,
      bundle.agent.phone ?? "",
    ]
      .filter(Boolean)
      .join("\n");
    const mailResult = await sendPacketEmail({
      to: target.email,
      subject,
      body,
      replyTo: bundle.agent.email ?? undefined,
      attachments,
    });
    const [row] = await db
      .insert(packetDispatches)
      .values({
        leaseId: id,
        utility: utilityTyped,
        toEmail: target.email,
        subject,
        body,
        attachmentCount: attachments.length,
        attachmentTotalBytes: totalBytes,
        status: mailResult.ok ? "sent" : "failed",
        channel: "email",
        providerMessageId: mailResult.providerId,
        errorMessage: mailResult.error ?? null,
      })
      .returning();
    if (mailResult.ok) {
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
        ok: mailResult.ok,
        dispatchId: row.id,
        channel: "email",
        humanSummary: mailResult.ok ? result.humanSummary : mailResult.error,
      },
      { status: mailResult.ok ? 200 : 502 }
    );
  }

  // ── Portal driver result ──
  if (!result.ok) {
    // Store the failure screenshot if we got one.
    let screenshotKey: string | null = null;
    if (result.errorScreenshot) {
      screenshotKey = `dispatch-screenshots/${id}/${uuidv4()}.png`;
      try {
        await uploadFile(result.errorScreenshot, screenshotKey, "image/png");
      } catch {
        screenshotKey = null;
      }
    }
    const [row] = await db
      .insert(packetDispatches)
      .values({
        leaseId: id,
        utility: utilityTyped,
        toEmail: `portal:${utilityTyped}`,
        subject: `Auto-submit via ${driver.label}`,
        body: `Driver: ${driver.label}\nChannel: portal\nResult: failed`,
        attachmentCount: packet.files.length,
        attachmentTotalBytes: packet.files.reduce(
          (s, f) => s + f.content.byteLength,
          0
        ),
        status: "failed",
        channel: "portal",
        confirmationScreenshotKey: screenshotKey,
        errorMessage: result.error,
      })
      .returning();
    return NextResponse.json(
      {
        ok: false,
        dispatchId: row.id,
        channel: "portal",
        error: result.error,
      },
      { status: 502 }
    );
  }

  // Portal success: upload the confirmation screenshot, record the row.
  let screenshotKey: string | null = null;
  if (result.confirmationScreenshot) {
    screenshotKey = `dispatch-screenshots/${id}/${uuidv4()}.png`;
    try {
      await uploadFile(result.confirmationScreenshot, screenshotKey, "image/png");
    } catch {
      screenshotKey = null;
    }
  }

  const [row] = await db
    .insert(packetDispatches)
    .values({
      leaseId: id,
      utility: utilityTyped,
      toEmail: `portal:${utilityTyped}`,
      subject: `Auto-submitted via ${driver.label}`,
      body: result.humanSummary,
      attachmentCount: packet.files.length,
      attachmentTotalBytes: packet.files.reduce(
        (s, f) => s + f.content.byteLength,
        0
      ),
      status: "sent",
      channel: "portal",
      confirmationReference: result.confirmationReference ?? null,
      confirmationScreenshotKey: screenshotKey,
    })
    .returning();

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

  return NextResponse.json({
    ok: true,
    dispatchId: row.id,
    channel: "portal",
    confirmationReference: result.confirmationReference ?? null,
    humanSummary: result.humanSummary,
  });
}
