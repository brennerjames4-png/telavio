/**
 * Provider-driver registry. Maps each utility type to the driver responsible
 * for submitting transfers on that provider's portal (or email, for gas).
 *
 * Unimplemented drivers are declared as stubs with `available: false` so the
 * UI can show "coming soon" rather than letting the agent click a button
 * that'll return a generic error.
 */

import type { UtilityType } from "@/lib/leases";
import { gasDriver } from "./gas";
import { iecDriver } from "./iec";
import { meiAvivimDriver } from "./mei-avivim";
import type { ProviderDriver } from "./types";

/**
 * Tel Aviv arnona: partially mapped, auto-submission blocked on SMS OTP.
 *
 * Flow I mapped manually (holders.tel-aviv.gov.il):
 *   1. Landing → click "כניסת שוכרים לנכס" (tenants entering) tab
 *   2. Click "מתחילים" (Start) → /user-idetification (their typo)
 *   3. Pick "כן" (this request is for me), "אני מיופה כוח" (POA), or
 *      "תאגיד או חברה" (corporation). For normal rentals, "כן" (tenant).
 *   4. Enter מספר חשבון לקוח (arnona account number) and click
 *      "להצגת הכתובת" (Display address) — the portal fetches the linked
 *      property from the municipal DB.
 *   5. **SMS OTP** sent to the phone on file (the tenant's mobile). The
 *      agent running our Playwright driver doesn't have that phone.
 *   6. After OTP: upload signed lease agreement + tenant ID scan +
 *      landlord ID scan + confirmation.
 *
 * Fully automating this requires a supervised-submit pattern:
 *   - Driver starts the flow, reaches the OTP page, screenshots it
 *   - Server returns "awaiting OTP" status + tenant's phone number
 *   - Agent texts tenant asking for the SMS code
 *   - Tenant forwards it back, agent types it into our UI
 *   - Server POSTs the OTP back to the Playwright session, which resumes
 *   - Session finishes and returns the confirmation screenshot
 *
 * That's a persistent Playwright session (hard on serverless) + a second
 * API endpoint + a UI prompt — too much for this pass. Keeping the driver
 * as `available: false` and letting agents use the "Send packet" flow,
 * which at least pre-assembles the ZIP so they can upload after they log
 * in with their own OTP.
 */
const tlvArnonaStub: ProviderDriver = {
  label: "Tel Aviv Arnona (ארנונה)",
  channel: "portal",
  available: false,
  async submit() {
    return {
      ok: false,
      channel: "portal",
      error:
        "Tel Aviv arnona requires an SMS OTP to the tenant's phone — full auto-submit needs a supervised handoff flow that isn't built yet. Use the 'Send packet' flow and upload manually at holders.tel-aviv.gov.il.",
    };
  },
};

export const DRIVERS: Record<UtilityType, ProviderDriver> = {
  electricity: iecDriver,
  water: meiAvivimDriver,
  gas: gasDriver,
  arnona: tlvArnonaStub,
};

export function driverFor(utility: UtilityType): ProviderDriver {
  return DRIVERS[utility];
}
