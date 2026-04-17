/**
 * Shared Playwright plumbing for portal drivers.
 *
 * One browser-per-submission is the right tradeoff here: submissions are rare
 * (handful per day per agent), and a fresh browser avoids cookie-leakage
 * between tenants and gives each driver a clean DOM to script against.
 *
 * Runs headless in production (no UI). In dev you can set
 * `TELAVIO_PLAYWRIGHT_HEADFUL=1` to watch the browser drive the form — very
 * useful when a provider changes their markup and we need to re-inspect.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { Browser, BrowserContext, Page } from "playwright";

/**
 * Is this runtime capable of launching a headless browser?
 * Vercel serverless functions aren't — Chromium's binary busts the 50MB
 * function-size limit. On Vercel the drivers short-circuit and the UI
 * should fall through to the Send Packet flow.
 */
export const PLAYWRIGHT_AVAILABLE =
  !process.env.VERCEL && !process.env.VERCEL_ENV;

export interface WithPageOptions {
  /** Override the Playwright browser channel / executablePath if needed. */
  viewport?: { width: number; height: number };
  /** Accept-language hint. Most Israeli portals default to Hebrew anyway. */
  acceptLanguage?: string;
  /** Store a video trace to this directory for post-hoc debugging. */
  videoDir?: string;
}

export async function withPage<T>(
  run: (page: Page, ctx: BrowserContext) => Promise<T>,
  opts: WithPageOptions = {}
): Promise<T> {
  if (!PLAYWRIGHT_AVAILABLE) {
    throw new Error(
      "Auto-submit drivers aren't available on this deployment. They require a worker with Chromium installed — run TelAvio on Fly.io / Railway / locally, or set up a Browserless.io integration. For now, use the 'Send packet' button to email the submission packet."
    );
  }
  // Dynamic import keeps Playwright out of the serverless bundle on Vercel.
  const { chromium } = await import("playwright");
  const headful = process.env.TELAVIO_PLAYWRIGHT_HEADFUL === "1";
  const browser: Browser = await chromium.launch({
    headless: !headful,
    // slowMo pauses between actions when debugging visually; 0 in prod.
    slowMo: headful ? 250 : 0,
  });
  try {
    const context = await browser.newContext({
      viewport: opts.viewport ?? { width: 1280, height: 900 },
      locale: "he-IL",
      extraHTTPHeaders: opts.acceptLanguage
        ? { "Accept-Language": opts.acceptLanguage }
        : { "Accept-Language": "he-IL,he;q=0.9,en;q=0.8" },
      recordVideo: opts.videoDir ? { dir: opts.videoDir } : undefined,
    });
    const page = await context.newPage();
    try {
      return await run(page, context);
    } finally {
      await context.close();
    }
  } finally {
    await browser.close();
  }
}

/** Grab a PNG screenshot of the current page, returning a Buffer. */
export async function snapshot(page: Page): Promise<Buffer> {
  return page.screenshot({ fullPage: true, type: "png" });
}

/**
 * Write packet files to a short-lived temp directory so the driver can point
 * <input type="file"> at them. Returns the directory path (caller is
 * responsible for cleaning up with fs.rm if they care).
 */
export function writePacketToTempDir(files: { filename: string; content: Buffer }[]): {
  dir: string;
  paths: string[];
} {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "telavio-packet-"));
  const paths: string[] = [];
  for (const f of files) {
    // Nested "photos/" filenames are flattened — we just write by basename
    // in the temp dir since portal file-inputs don't preserve directory paths.
    const safeName = f.filename.replace(/[\\/]/g, "_");
    const p = path.join(dir, safeName);
    fs.writeFileSync(p, f.content);
    paths.push(p);
  }
  return { dir, paths };
}

/** Best-effort cleanup of a temp dir. Swallows errors. */
export function cleanupTempDir(dir: string): void {
  try {
    fs.rmSync(dir, { recursive: true, force: true });
  } catch {
    // ignore
  }
}
