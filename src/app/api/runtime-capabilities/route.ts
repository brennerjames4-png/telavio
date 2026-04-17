/**
 * Exposes server-runtime capabilities so the client can flip UI affordances
 * without hardcoding environment detection in the bundle. Primarily used by
 * the transfer hub to gate the Auto-submit button on utilities whose driver
 * needs Playwright (Chromium) — which isn't available on Vercel serverless.
 */

import { NextResponse } from "next/server";
import { PLAYWRIGHT_AVAILABLE } from "@/lib/providers/playwright-utils";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({
    playwrightAvailable: PLAYWRIGHT_AVAILABLE,
    // `email` channel (gas) only needs RESEND_API_KEY — no runtime constraint.
    emailAvailable: !!process.env.RESEND_API_KEY,
  });
}
