import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import { utilityTransfers } from "@/db/schema";
import {
  assembleUtilityPdfInput,
  loadLeaseBundle,
  type UtilityType,
} from "@/lib/leases";
import { generateUtilityTransferPdf } from "@/lib/utility-pdf";

const UTILITIES: UtilityType[] = ["electricity", "water", "gas", "arnona"];

export const runtime = "nodejs"; // pdf-lib + fontkit need node, not edge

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
  const utilityTyped = utility as UtilityType;

  const bundle = await loadLeaseBundle(id, session.user.id);
  if (!bundle) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const pdfBytes = await generateUtilityTransferPdf(
    assembleUtilityPdfInput(bundle, utilityTyped)
  );

  // Stamp the transfer row so the dashboard knows a form has been generated.
  const transfer = bundle.transfers.find((t) => t.utility === utilityTyped);
  await db
    .update(utilityTransfers)
    .set({
      status:
        transfer?.status === "pending" ? "form_generated" : transfer?.status,
      pdfGeneratedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(utilityTransfers.leaseId, id),
        eq(utilityTransfers.utility, utilityTyped)
      )
    );

  const filenameSafeAddress = bundle.listing.address
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .slice(0, 40);
  const filename = `telavio-${utilityTyped}-${filenameSafeAddress || "transfer"}.pdf`;

  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
