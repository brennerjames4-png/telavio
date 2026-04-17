/**
 * Submission packet endpoint — "one click, one provider, one ZIP."
 *
 * Uses the shared packet builder so the contents stay identical between this
 * download route and the dispatch (email) route. Only the transport differs:
 * here we ZIP and stream back; in dispatch we attach to an email.
 */

import { NextResponse } from "next/server";
import JSZip from "jszip";
import { auth } from "@/auth";
import { loadLeaseBundle, type UtilityType } from "@/lib/leases";
import { buildSubmissionPacket } from "@/lib/submission-packet";

const UTILITIES: UtilityType[] = ["electricity", "water", "gas", "arnona"];

export const runtime = "nodejs";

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

  const packet = await buildSubmissionPacket(bundle, utilityTyped);

  const zip = new JSZip();
  for (const file of packet.files) {
    zip.file(file.filename, file.content);
  }
  const zipBuffer = await zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });

  return new NextResponse(new Uint8Array(zipBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${packet.baseFilename}.zip"`,
      "Cache-Control": "private, no-store",
    },
  });
}
