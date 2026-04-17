/**
 * Notification dispatcher for lease events.
 *
 * Called from the message POST routes (and eventually from signing / status-
 * change events) so we have ONE place to add WhatsApp / email / webhook
 * delivery backends without touching the route files.
 *
 * Current backends:
 *   - console (always on, useful for dev)
 *   - webhook (opt-in via env: TELAVIO_NOTIFY_WEBHOOK_URL)
 *       — POSTs a JSON event to any URL you configure. Use with Zapier,
 *         n8n, Slack incoming-webhooks, or a custom handler.
 *   - whatsapp (stub, disabled until TELAVIO_WHATSAPP_* env is set —
 *       wire up Twilio / Meta Cloud API when ready).
 *
 * Returning fast matters — the POST-message route awaits this. Webhook calls
 * are fire-and-forget on a short timeout so a slow receiver can't stall the
 * user's send.
 */

import type { ParticipantRole } from "./roles";

export type LeaseNotification = {
  kind: "message" | "signed-tenant" | "signed-landlord";
  leaseId: string;
  listingAddress: string;
  actorRole: ParticipantRole;
  actorName: string;
  /** Present for kind: "message" */
  body?: string;
  /** Links to each role's relevant portal (whichever we can generate). */
  links: {
    agent?: string;
    tenant?: string;
    landlord?: string;
  };
};

const WEBHOOK_URL = process.env.TELAVIO_NOTIFY_WEBHOOK_URL;
const WEBHOOK_TIMEOUT_MS = 2500;

/** Log one line to stdout so the event is observable in dev / production logs. */
function logBackend(event: LeaseNotification) {
  const parts = [
    "[notify]",
    event.kind,
    `lease=${event.leaseId.slice(0, 8)}`,
    `by=${event.actorRole}:${event.actorName}`,
  ];
  if (event.body) parts.push(`body="${event.body.slice(0, 60).replace(/\s+/g, " ")}"`);
  // eslint-disable-next-line no-console
  console.log(parts.join(" "));
}

/** POST the event to a configured webhook, with a hard timeout. */
async function webhookBackend(event: LeaseNotification) {
  if (!WEBHOOK_URL) return;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), WEBHOOK_TIMEOUT_MS);
  try {
    await fetch(WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(event),
      signal: ctrl.signal,
    });
  } catch {
    // Webhook failures are logged but never bubble up — the user's action
    // has already been persisted to the DB by the time we get here.
    // eslint-disable-next-line no-console
    console.warn("[notify] webhook failed", WEBHOOK_URL);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Stub for WhatsApp fan-out. Disabled until you add Twilio (or Meta Cloud API)
 * credentials. Sketch:
 *
 *   const twilio = require("twilio")(TWILIO_SID, TWILIO_TOKEN);
 *   for (const targetRole of ["agent", "tenant", "landlord"]) {
 *     if (targetRole === event.actorRole) continue; // don't notify the sender
 *     const number = lookupNumber(event, targetRole);
 *     if (!number) continue;
 *     await twilio.messages.create({
 *       from: `whatsapp:${TWILIO_FROM}`,
 *       to: `whatsapp:${number}`,
 *       body: buildMessageFor(targetRole, event),
 *     });
 *   }
 *
 * Kept as a no-op here so the rest of the app doesn't depend on a paid API.
 */
async function whatsappBackend(_event: LeaseNotification) {
  // no-op until TELAVIO_WHATSAPP_SID / _TOKEN / _FROM are configured
}

/** Main entry point. Non-throwing. */
export async function notifyLeaseEvent(event: LeaseNotification): Promise<void> {
  // Run backends in parallel — none of them should depend on another.
  await Promise.allSettled([
    Promise.resolve(logBackend(event)),
    webhookBackend(event),
    whatsappBackend(event),
  ]);
}
