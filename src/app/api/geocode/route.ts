import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { geocodeAddress } from "@/lib/geocode";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { address } = await req.json();
  if (!address || typeof address !== "string") {
    return NextResponse.json(
      { error: "Address is required" },
      { status: 400 }
    );
  }

  const result = await geocodeAddress(address);
  if (!result) {
    return NextResponse.json(
      { error: "Could not geocode address" },
      { status: 404 }
    );
  }

  return NextResponse.json(result);
}
