/**
 * Provider-driver interface for automated portal submissions.
 *
 * Each utility gets a driver (electricity → IEC, water → Mei Avivim, etc.)
 * that knows how to fill that provider's online form using Playwright.
 *
 * Gas is the special case: there's no online form — the "driver" is just an
 * email dispatch. The interface still exists so the dispatch endpoint can
 * call `driver.submit()` uniformly regardless of channel.
 */

import type { UtilityType, LeaseBundle } from "@/lib/leases";
import type { BuiltPacket } from "@/lib/submission-packet";

export type DriverChannel = "email" | "portal";

export interface DriverInput {
  bundle: LeaseBundle;
  utility: UtilityType;
  packet: BuiltPacket;
  /** Free-text notes the agent typed into the Send Packet modal. */
  agentNotes?: string;
}

export type DriverResult =
  | {
      ok: true;
      channel: DriverChannel;
      /** Reference number or id returned by the provider (if any). */
      confirmationReference?: string;
      /** PNG screenshot of the success page, for portal drivers. */
      confirmationScreenshot?: Buffer;
      /** Human-readable note shown in the dispatch history ("Submitted via IEC portal"). */
      humanSummary: string;
    }
  | {
      ok: false;
      channel: DriverChannel;
      /** Error message shown to the agent + stored on packet_dispatches.error_message. */
      error: string;
      /** Screenshot of whatever state the browser was in when it failed —
       *  invaluable for debugging portal changes. Portal drivers only. */
      errorScreenshot?: Buffer;
    };

export interface ProviderDriver {
  /** Human-readable provider name shown in UI ("חברת החשמל", "Mei Avivim"). */
  label: string;
  /** email = just send the packet via Resend. portal = run Playwright. */
  channel: DriverChannel;
  /** True when this driver is ready for production use. Lets us ship the
   *  interface before every driver is complete — incomplete drivers return
   *  false and the UI hides the "Auto-submit" option. */
  available: boolean;
  submit(input: DriverInput): Promise<DriverResult>;
}
