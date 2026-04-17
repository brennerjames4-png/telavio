/**
 * Gas "driver" — email-only.
 *
 * Pazgas / Amisragas / Supergas all accept transfer-of-ownership requests
 * by email, and that's the recommended primary channel. So "auto-submission"
 * for gas is literally just firing off the packet via Resend. The dispatch
 * route already does that; this driver exists so the channel-routing logic
 * in the dispatch endpoint has a uniform `driver.submit()` call site.
 *
 * If the Resend send succeeds the driver returns ok=true; the caller
 * recognises channel=email and writes the row the same way the legacy
 * email path already does.
 */

import { PROVIDER_EMAIL_TARGETS } from "@/lib/provider-directory";
import type { DriverInput, DriverResult, ProviderDriver } from "./types";

export const gasDriver: ProviderDriver = {
  label: "Gas (email)",
  channel: "email",
  available: true,
  async submit(_input: DriverInput): Promise<DriverResult> {
    // The actual email send lives in the dispatch endpoint because it also
    // needs to write the packet_dispatches row. This driver just signals
    // "yes, email is the correct channel for gas — proceed with the normal
    // email dispatch flow using a default provider email".
    const preferred = PROVIDER_EMAIL_TARGETS.gas[0];
    return {
      ok: true,
      channel: "email",
      humanSummary: preferred
        ? `Packet emailed to ${preferred.label} (${preferred.email})`
        : "Packet emailed to gas provider",
    };
  },
};
