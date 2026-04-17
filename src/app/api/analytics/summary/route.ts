import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/db";
import { pageViews, interactions } from "@/db/schema";
import { eq, and, gte, sql } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const agentId = session.user.id;
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  // Get 7-day and 30-day views
  const [views7d] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(pageViews)
    .where(
      and(
        eq(pageViews.agentId, agentId),
        gte(pageViews.timestamp, sevenDaysAgo)
      )
    );

  const [views30d] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(pageViews)
    .where(
      and(
        eq(pageViews.agentId, agentId),
        gte(pageViews.timestamp, thirtyDaysAgo)
      )
    );

  // Get interaction breakdown for last 7 days
  const interactionCounts = await db
    .select({
      type: interactions.type,
      count: sql<number>`count(*)::int`,
    })
    .from(interactions)
    .where(
      and(
        eq(interactions.agentId, agentId),
        gte(interactions.timestamp, sevenDaysAgo)
      )
    )
    .groupBy(interactions.type);

  // Get daily views for last 7 days (for mini chart)
  const dailyViews = await db
    .select({
      date: sql<string>`to_char(${pageViews.timestamp}, 'YYYY-MM-DD')`,
      count: sql<number>`count(*)::int`,
    })
    .from(pageViews)
    .where(
      and(
        eq(pageViews.agentId, agentId),
        gte(pageViews.timestamp, sevenDaysAgo)
      )
    )
    .groupBy(sql`to_char(${pageViews.timestamp}, 'YYYY-MM-DD')`)
    .orderBy(sql`to_char(${pageViews.timestamp}, 'YYYY-MM-DD')`);

  // Get top listings by views (last 30 days)
  const topListings = await db
    .select({
      listingId: pageViews.listingId,
      count: sql<number>`count(*)::int`,
    })
    .from(pageViews)
    .where(
      and(
        eq(pageViews.agentId, agentId),
        gte(pageViews.timestamp, thirtyDaysAgo),
        sql`${pageViews.listingId} is not null`
      )
    )
    .groupBy(pageViews.listingId)
    .orderBy(sql`count(*) desc`)
    .limit(5);

  // Build interaction map
  const interactionMap: Record<string, number> = {};
  for (const row of interactionCounts) {
    interactionMap[row.type] = row.count;
  }

  return NextResponse.json({
    views7d: views7d?.count ?? 0,
    views30d: views30d?.count ?? 0,
    interactions7d: interactionMap,
    dailyViews,
    topListings,
  });
}
