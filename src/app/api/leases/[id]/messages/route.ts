/**
 * Agent side of the 3-party lease thread.
 * - GET: list messages on the lease (agent must own the lease)
 * - POST: add an agent-authored message, optionally with an attachment
 */

import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import { leaseMessages, leases } from "@/db/schema";
import { parseMessageInput, persistMessage } from "@/lib/lease-messages";
import { withAttachmentUrls } from "@/lib/message-attachments";

export const runtime = "nodejs"; // multipart + S3 SDK

async function authedLease(id: string, agentId: string) {
  const [row] = await db
    .select({ id: leases.id })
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
  if (!(await authedLease(id, session.user.id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const rows = await db
    .select()
    .from(leaseMessages)
    .where(eq(leaseMessages.leaseId, id))
    .orderBy(asc(leaseMessages.createdAt));

  // Bump the agent's read watermark as a side effect of opening the thread.
  await db
    .update(leases)
    .set({ agentLastReadAt: new Date() })
    .where(eq(leases.id, id));

  return NextResponse.json(await withAttachmentUrls(rows));
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id || !session.user.name) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  if (!(await authedLease(id, session.user.id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const parsed = await parseMessageInput(req);
  if ("error" in parsed) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const row = await persistMessage({
    leaseId: id,
    senderRole: "agent",
    senderName: session.user.name,
    input: parsed,
  });

  const [withUrl] = await withAttachmentUrls([row]);
  return NextResponse.json(withUrl, { status: 201 });
}
