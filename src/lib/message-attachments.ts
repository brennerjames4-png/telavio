/**
 * Decorate message rows with presigned R2 URLs so the client can render
 * inline images / download links without needing its own B2 credentials.
 *
 * Mirrors `src/lib/photos.ts:withSignedUrls` but for lease_messages. URLs
 * expire in 7 days (B2 max); the client refreshes by refetching the thread.
 */

import { getPresignedUrl } from "@/lib/r2";

interface MessageRow {
  id: string;
  leaseId: string;
  senderRole: "agent" | "tenant" | "landlord";
  senderName: string;
  body: string;
  attachmentKey: string | null;
  attachmentMime: string | null;
  attachmentName: string | null;
  attachmentSize: number | null;
  attachmentTargetUtility?: "electricity" | "water" | "gas" | "arnona" | null;
  createdAt: Date | string;
}

export interface MessageWithAttachment extends MessageRow {
  /** Fresh presigned GET URL for the attachment, if one is present. */
  attachmentUrl: string | null;
}

export async function withAttachmentUrls<T extends MessageRow>(
  rows: T[]
): Promise<(T & { attachmentUrl: string | null })[]> {
  return Promise.all(
    rows.map(async (row) => ({
      ...row,
      attachmentUrl: row.attachmentKey
        ? await getPresignedUrl(row.attachmentKey)
        : null,
    }))
  );
}
