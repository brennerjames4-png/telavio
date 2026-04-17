/**
 * Thin email-sending abstraction so the rest of the app doesn't depend on a
 * specific provider. Today: Resend if `RESEND_API_KEY` is set, console-log
 * fallback otherwise (so local development works without credentials).
 *
 * Keep this module free of business logic — callers build the subject/body
 * and pass a full list of attachments. One job: hand a packet to the email
 * provider and return what happened.
 */

import { Resend } from "resend";

export interface EmailAttachment {
  filename: string;
  content: Buffer;
  contentType?: string;
}

export interface SendEmailInput {
  to: string;
  subject: string;
  /** Plain-text body. A simple <pre> wrapper is used for HTML. */
  body: string;
  replyTo?: string;
  attachments?: EmailAttachment[];
}

export interface SendEmailResult {
  ok: boolean;
  providerId: string | null;
  error?: string;
}

const RESEND_FROM =
  process.env.TELAVIO_EMAIL_FROM ?? "TelAvio <onboarding@resend.dev>";
const RESEND_KEY = process.env.RESEND_API_KEY;

// Resend caps at ~40MB total payload (base64-encoded inline). Stay under
// comfortably so large packets don't quietly fail.
const MAX_TOTAL_ATTACHMENT_BYTES = 30 * 1024 * 1024;

export async function sendPacketEmail(
  input: SendEmailInput
): Promise<SendEmailResult> {
  const totalBytes = (input.attachments ?? []).reduce(
    (sum, a) => sum + a.content.byteLength,
    0
  );
  if (totalBytes > MAX_TOTAL_ATTACHMENT_BYTES) {
    return {
      ok: false,
      providerId: null,
      error: `Attachments too large (${Math.round(totalBytes / 1024 / 1024)}MB; max ${Math.round(MAX_TOTAL_ATTACHMENT_BYTES / 1024 / 1024)}MB)`,
    };
  }

  if (!RESEND_KEY) {
    // Dev / no-credentials fallback. Log the envelope so you can see it
    // went out; return a synthetic id so callers work the same.
    // eslint-disable-next-line no-console
    console.log(
      "[email:dev]",
      `to=${input.to}`,
      `subject="${input.subject}"`,
      `body_len=${input.body.length}`,
      `attachments=${input.attachments?.length ?? 0}`
    );
    return { ok: true, providerId: "dev-no-send" };
  }

  const resend = new Resend(RESEND_KEY);
  try {
    const { data, error } = await resend.emails.send({
      from: RESEND_FROM,
      to: input.to,
      replyTo: input.replyTo,
      subject: input.subject,
      // Wrap plain text in <pre> so line breaks and spacing survive without a
      // full HTML template. Callers that want richer formatting can switch.
      html: `<pre style="font-family: system-ui, -apple-system, sans-serif; white-space: pre-wrap; font-size: 14px; line-height: 1.5;">${escapeHtml(
        input.body
      )}</pre>`,
      text: input.body,
      attachments: input.attachments?.map((a) => ({
        filename: a.filename,
        content: a.content,
        contentType: a.contentType,
      })),
    });
    if (error) {
      return { ok: false, providerId: null, error: error.message };
    }
    return { ok: true, providerId: data?.id ?? null };
  } catch (e) {
    return {
      ok: false,
      providerId: null,
      error: e instanceof Error ? e.message : "send failed",
    };
  }
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
