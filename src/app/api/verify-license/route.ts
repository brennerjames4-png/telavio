import { NextResponse } from "next/server";
import { verifyBrokerLicense } from "@/lib/license";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const license = searchParams.get("license");

  if (!license) {
    return NextResponse.json(
      { error: "License number is required" },
      { status: 400 }
    );
  }

  const result = await verifyBrokerLicense(license);

  return NextResponse.json(result);
}
