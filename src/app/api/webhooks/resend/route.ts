/**
 * Resend webhook receiver.
 *
 * Takes delivery events (delivered, bounced, complained, delivery_delayed)
 * and updates the matching packet_dispatches row so agents see real
 * downstream state — not just "we handed it to the SMTP layer".
 *
 * Signature verification uses svix (which is what Resend ships webhooks via).
 * Set `RESEND_WEBHOOK_SECRET` to the signing secret shown on the Resend
 * dashboard; without it, the route refuses all requests.
 *
 * Unknown event types are acknowledged with 200 so Resend doesn't retry them
 * forever, but we don't mutate any rows.
 */

import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { Webhook } from "svix";
import { db } from "@/db";
import { packetDispatches } from "@/db/schema";

export const runtime = "nodejs";

// Map Resend event types to our status enum. "delivery_delayed" intentionally
// doesn't move the status — the dispatch is still in-flight, and eventually
// we'll either get a "delivered" or "bounced" to settle it.
const EVENT_TO_STATUS: Record<string, "delivered" | "bounced" | "complained"> = {
  "email.delivered": "delivered",
  "email.bounced": "bounced",
  "email.complained": "complained",
};

interface ResendEvent {
  type?: string;
  data?: {
    email_id?: string;
    to?: string | string[];
    subject?: string;
    reason?: string;
  };
}

export async function POST(req: Request) {
  const secret = process.env.RESEND_WEBHOOK_SECRET;
  if (!secret) {
    // Fail closed — accepting unsigned webhooks would let anyone flip our
    // dispatch rows to "bounced" and mess with the agent's view.
    return NextResponse.json(
      { error: "Webhook not configured" },
      { status: 503 }
    );
  }

  const payload = await req.text();
  const headers = {
    "svix-id": req.headers.get("svix-id") ?? "",
    "svix-timestamp": req.headers.get("svix-timestamp") ?? "",
    "svix-signature": req.headers.get("svix-signature") ?? "",
  };

  let event: ResendEvent;
  try {
    const wh = new Webhook(secret);
    event = wh.verify(payload, headers) as ResendEvent;
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const eventType = event.type;
  const emailId = event.data?.email_id;

  if (!eventType || !emailId) {
    // Acknowledge without doing anything — we received a shape we don't
    // recognise. Returning 200 stops Resend from retrying.
    return NextResponse.json({ ok: true, skipped: "malformed" });
  }

  const newStatus = EVENT_TO_STATUS[eventType];
  if (!newStatus) {
    // Event we don't act on (e.g. email.sent, email.delivery_delayed) —
    // acknowledge and move on.
    return NextResponse.json({ ok: true, skipped: eventType });
  }

  // Resend's email_id is what we stored as provider_message_id. Multiple
  // dispatches may share an id in theory; we update all that match.
  const result = await db
    .update(packetDispatches)
    .set({
      status: newStatus,
      errorMessage:
        newStatus === "bounced" || newStatus === "complained"
          ? event.data?.reason ?? null
          : null,
    })
    .where(eq(packetDispatches.providerMessageId, emailId))
    .returning({ id: packetDispatches.id });

  return NextResponse.json({
    ok: true,
    eventType,
    updated: result.length,
  });
}
