/**
 * Landlord-side PDF download. Same generated file as everyone else;
 * gated by the landlord's access token instead of agent session or tenant token.
 */

import { NextResponse } from "next/server";
import {
  assembleUtilityPdfInput,
  loadLeaseBundleByLandlordToken,
  type UtilityType,
} from "@/lib/leases";
import { generateUtilityTransferPdf } from "@/lib/utility-pdf";

const UTILITIES: UtilityType[] = ["electricity", "water", "gas", "arnona"];

export const runtime = "nodejs";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ token: string; utility: string }> }
) {
  const { token, utility } = await params;

  if (!UTILITIES.includes(utility as UtilityType)) {
    return NextResponse.json({ error: "Invalid utility" }, { status: 400 });
  }
  const utilityTyped = utility as UtilityType;

  const bundle = await loadLeaseBundleByLandlordToken(token);
  if (!bundle) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const pdfBytes = await generateUtilityTransferPdf(
    assembleUtilityPdfInput(bundle, utilityTyped)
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
