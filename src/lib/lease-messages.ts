/**
 * Shared helpers for the 3 lease-message POST endpoints.
 *
 * Message creation is identical across agent / tenant / landlord — what
 * changes is only how the caller's identity is resolved. Each route
 * authenticates in its own way and then hands off here.
 */

import { eq } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";
import { db } from "@/db";
import { leaseMessages, leases, listings } from "@/db/schema";
import { uploadFile } from "@/lib/r2";
import { notifyLeaseEvent } from "@/lib/notify";
import type { ParticipantRole } from "@/lib/roles";

// Accept small-ish attachments. Meter photos from a phone are ~2-4MB; we
// cap at 15MB to leave headroom without letting someone drop a movie.
const MAX_ATTACHMENT_BYTES = 15 * 1024 * 1024;
const MAX_BODY_LEN = 4000;

// Allowlist the content types we'll ever accept. If someone needs to attach
// a PDF from a provider (common — refund notices, confirmation letters) we
// want to support that. Anything else is rejected to keep the surface small.
const ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/heic",
  "image/heif",
  "image/webp",
  "application/pdf",
]);

const UTILITY_VALUES = ["electricity", "water", "gas", "arnona"] as const;
type UtilityValue = (typeof UTILITY_VALUES)[number];

export interface ParsedMessageInput {
  body: string;
  attachment?: {
    buffer: Buffer;
    name: string;
    mime: string;
    size: number;
  };
  /** Which utility the attachment is relevant to. NULL = "include in every
   *  utility's submission packet" (useful for ID scans that every provider
   *  wants); a single utility = "only include in that packet". */
  attachmentTargetUtility?: UtilityValue | null;
}

/**
 * Parse either a JSON body `{ body: "..." }` or multipart/form-data with
 * `body` text field + optional `file` part. Returns either the parsed payload
 * or an error message that the route can surface as a 400.
 */
export async function parseMessageInput(
  req: Request
): Promise<ParsedMessageInput | { error: string }> {
  const contentType = req.headers.get("content-type") ?? "";

  if (contentType.includes("application/json")) {
    let json: unknown;
    try {
      json = await req.json();
    } catch {
      return { error: "Invalid JSON" };
    }
    const body =
      json && typeof json === "object" && "body" in json
        ? String((json as Record<string, unknown>).body ?? "")
        : "";
    const trimmed = body.trim();
    if (!trimmed) return { error: "Message body is required" };
    if (trimmed.length > MAX_BODY_LEN) return { error: "Message too long" };
    return { body: trimmed };
  }

  if (contentType.includes("multipart/form-data")) {
    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      return { error: "Invalid multipart form" };
    }
    const rawBody = (form.get("body") ?? "").toString().trim();
    const file = form.get("file");

    if (!rawBody && !(file instanceof File)) {
      return { error: "Message body or file is required" };
    }
    if (rawBody.length > MAX_BODY_LEN) return { error: "Message too long" };

    let attachment: ParsedMessageInput["attachment"];
    if (file instanceof File && file.size > 0) {
      if (file.size > MAX_ATTACHMENT_BYTES) {
        return { error: "Attachment is too large (15 MB max)" };
      }
      if (!ALLOWED_MIME.has(file.type)) {
        return { error: `Unsupported attachment type: ${file.type}` };
      }
      const buffer = Buffer.from(await file.arrayBuffer());
      attachment = {
        buffer,
        name: file.name || "attachment",
        mime: file.type,
        size: file.size,
      };
    }

    // Optional utility tag. "all" or empty = null = include in every packet.
    let attachmentTargetUtility: UtilityValue | null = null;
    if (attachment) {
      const rawTarget = (form.get("attachmentTargetUtility") ?? "")
        .toString()
        .trim()
        .toLowerCase();
      if (rawTarget && rawTarget !== "all") {
        if (!UTILITY_VALUES.includes(rawTarget as UtilityValue)) {
          return { error: `Unknown utility tag: ${rawTarget}` };
        }
        attachmentTargetUtility = rawTarget as UtilityValue;
      }
    }

    // Fall back to a neutral caption when only a file was sent. Keeps the
    // body column required at the DB layer without forcing the client to
    // invent a caption they didn't mean to write.
    const body = rawBody || (attachment ? "📎 " + attachment.name : "");
    return { body, attachment, attachmentTargetUtility };
  }

  return { error: "Expected application/json or multipart/form-data" };
}

/**
 * Insert a message (with optional attachment uploaded to R2), bump the
 * sender's read watermark, and fire a notification to the other two parties.
 * Returns the inserted row.
 */
export async function persistMessage(opts: {
  leaseId: string;
  senderRole: ParticipantRole;
  senderName: string;
  input: ParsedMessageInput;
}) {
  const { leaseId, senderRole, senderName, input } = opts;

  // 1. If there's a file, upload to R2 first so we only persist a message
  //    row when we have a durable storage key.
  let attachmentKey: string | null = null;
  let attachmentMime: string | null = null;
  let attachmentName: string | null = null;
  let attachmentSize: number | null = null;

  if (input.attachment) {
    const extMatch = /\.[a-zA-Z0-9]{1,5}$/.exec(input.attachment.name);
    const ext = extMatch ? extMatch[0] : "";
    attachmentKey = `lease-messages/${leaseId}/${uuidv4()}${ext}`;
    await uploadFile(
      input.attachment.buffer,
      attachmentKey,
      input.attachment.mime
    );
    attachmentMime = input.attachment.mime;
    attachmentName = input.attachment.name;
    attachmentSize = input.attachment.size;
  }

  // 2. Insert the row.
  const [row] = await db
    .insert(leaseMessages)
    .values({
      leaseId,
      senderRole,
      senderName,
      body: input.body,
      attachmentKey,
      attachmentMime,
      attachmentName,
      attachmentSize,
      attachmentTargetUtility: input.attachmentTargetUtility ?? null,
    })
    .returning();

  // 3. Stamp the sender's watermark so their own post doesn't count as unread.
  const watermarkCol =
    senderRole === "agent"
      ? { agentLastReadAt: new Date() }
      : senderRole === "tenant"
        ? { tenantLastReadAt: new Date() }
        : { landlordLastReadAt: new Date() };
  await db.update(leases).set(watermarkCol).where(eq(leases.id, leaseId));

  // 4. Notify the other parties. Fetch the minimal data needed for links.
  const [leaseRow] = await db
    .select({
      id: leases.id,
      address: listings.address,
      tenantToken: leases.tenantAccessToken,
      landlordToken: leases.landlordAccessToken,
    })
    .from(leases)
    .innerJoin(listings, eq(listings.id, leases.listingId))
    .where(eq(leases.id, leaseId))
    .limit(1);
  if (leaseRow) {
    const origin =
      process.env.NEXT_PUBLIC_APP_ORIGIN ?? "https://telavio.app";
    await notifyLeaseEvent({
      kind: "message",
      leaseId: leaseRow.id,
      listingAddress: leaseRow.address,
      actorRole: senderRole,
      actorName: senderName,
      body: input.body,
      links: {
        agent: `${origin}/dashboard/leases/${leaseRow.id}`,
        tenant: `${origin}/rent/${leaseRow.tenantToken}`,
        landlord: `${origin}/handover/${leaseRow.landlordToken}`,
      },
    });
  }

  return row;
}
