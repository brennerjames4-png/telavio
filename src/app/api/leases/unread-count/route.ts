/**
 * Lightweight endpoint for the sidebar badge — returns total unread message
 * count across all leases owned by the current agent. Polled from the client.
 */

import { NextResponse } from "next/server";
import { and, eq, gt, isNull, ne, or, sql } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import { leaseMessages, leases } from "@/db/schema";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ total: 0 });
  }

  const [row] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(leaseMessages)
    .innerJoin(leases, eq(leases.id, leaseMessages.leaseId))
    .where(
      and(
        eq(leases.agentId, session.user.id),
        ne(leaseMessages.senderRole, "agent"),
        or(
          isNull(leases.agentLastReadAt),
          gt(leaseMessages.createdAt, leases.agentLastReadAt)
        )
      )
    );

  return NextResponse.json({ total: row?.total ?? 0 });
}
