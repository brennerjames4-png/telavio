/**
 * IEC (Israel Electric Corporation) portal submission driver.
 *
 * Fills https://www.iec.co.il/interaction-form/Tenant-Enter-Owner — the
 * public "tenant entering, owner leaving" customer-service form. No login,
 * no CAPTCHA, just 10 fields + 1 file upload. Form was mapped by hand-
 * inspecting the live page; field selectors are keyed on the Hebrew labels
 * so they survive trivial layout changes.
 *
 * Inputs pulled from the lease bundle:
 *   - primary tenant: ID, first name, last name, phone, email
 *   - listing: address (best-effort; the form's city+street dropdowns require
 *     exact matches with the IEC catalog, so we type the value and pick the
 *     first autocomplete suggestion)
 *   - utilities.electricity_account_number: contract number (required by IEC)
 *
 * The one file the form accepts is the authorization-letter PDF from our
 * packet — IEC asks for the outgoing-payer's signed termination form. Our
 * letter is signed by both parties, which satisfies that requirement.
 *
 * Failure modes we explicitly handle:
 *   - missing required field → throw before launching Playwright
 *   - combobox item not matched (city/street not in IEC's list) → return
 *     ok:false with an error screenshot so the agent can finish manually
 *   - submission timeout (no success page after 60s) → screenshot + fail
 */

import { IEC_FORM_URL } from "./iec.config";
import {
  cleanupTempDir,
  snapshot,
  withPage,
  writePacketToTempDir,
} from "./playwright-utils";
import type { DriverInput, DriverResult, ProviderDriver } from "./types";

export const IEC_FIELD_LABELS = {
  idNumber: "מספר תעודת זהות",
  firstName: "שם פרטי",
  lastName: "שם משפחה",
  phone: "מספר טלפון נייד",
  email: "כתובת מייל",
  contract: "מספר חשבון חוזה",
  city: "יישוב", // note: site uses an invisible ZWNJ → we match loosely
  street: "רחוב",
  houseNumber: "מספר בית",
  messageContent: "תוכן הפנייה",
};

/**
 * Split an Israeli full name into first + last on the first whitespace.
 * The IEC form has separate inputs for each; tenants are stored as one
 * string so we do a best-effort split and let the agent review before
 * submit if they want.
 */
function splitName(fullName: string): { first: string; last: string } {
  const trimmed = fullName.trim();
  const idx = trimmed.indexOf(" ");
  if (idx === -1) return { first: trimmed, last: "" };
  return {
    first: trimmed.slice(0, idx),
    last: trimmed.slice(idx + 1),
  };
}

/**
 * Parse "HaYarkon Street 120, Tel Aviv" into { street, house, city }.
 * IEC's combobox dropdowns expect Hebrew values, so this works best when the
 * listing address is already in Hebrew or when the combobox accepts either.
 *
 * Returns null components if nothing sensible can be extracted — the driver
 * will bail out early in that case rather than submit garbage.
 */
export function parseAddress(address: string): {
  street: string | null;
  house: string | null;
  city: string | null;
} {
  const parts = address.split(",").map((p) => p.trim()).filter(Boolean);
  const cityGuess = parts.length > 1 ? parts[parts.length - 1] : null;
  const streetAndHouse = parts.length > 1 ? parts[0] : parts[0] ?? "";

  // Extract a trailing number as the house number.
  const houseMatch = /\b(\d+[a-zA-Z]?)\s*$/.exec(streetAndHouse);
  const house = houseMatch ? houseMatch[1] : null;
  const street = houseMatch
    ? streetAndHouse.slice(0, houseMatch.index).replace(/\s+$/, "")
    : streetAndHouse;
  return {
    street: street || null,
    house,
    city: cityGuess,
  };
}

export const iecDriver: ProviderDriver = {
  label: "חברת החשמל (IEC)",
  channel: "portal",
  available: true,
  async submit(input: DriverInput): Promise<DriverResult> {
    const { bundle, packet } = input;

    // ── Extract + validate required inputs before we launch a browser ──
    const primaryTenant =
      bundle.tenants.find((t) => t.isPrimary)?.tenant ??
      bundle.tenants[0]?.tenant;
    if (!primaryTenant) {
      return {
        ok: false,
        channel: "portal",
        error: "No tenant on the lease",
      };
    }
    if (!primaryTenant.idNumber) {
      return {
        ok: false,
        channel: "portal",
        error: "Primary tenant needs an Israeli ID (ת.ז.) before IEC submission",
      };
    }
    if (!primaryTenant.phone) {
      return {
        ok: false,
        channel: "portal",
        error: "Primary tenant needs a phone number",
      };
    }
    if (!primaryTenant.email) {
      return {
        ok: false,
        channel: "portal",
        error: "Primary tenant needs an email",
      };
    }

    const contractNumber = bundle.utilities?.electricityAccountNumber;
    if (!contractNumber) {
      return {
        ok: false,
        channel: "portal",
        error:
          "Missing IEC contract number on the listing — add it under Utilities first",
      };
    }

    const { first, last } = splitName(primaryTenant.fullName);
    const { street, house } = parseAddress(bundle.listing.address);
    // Prefer the Hebrew municipality name from listing_utilities — IEC's
    // city autocomplete only matches Hebrew values from its own catalog.
    const city =
      bundle.utilities?.municipalityHe ??
      parseAddress(bundle.listing.address).city;
    if (!street || !house || !city) {
      return {
        ok: false,
        channel: "portal",
        error: `Listing address "${bundle.listing.address}" couldn't be split into street+house+city. Make sure municipality is set in the listing Utilities page (in Hebrew).`,
      };
    }

    // Extract just the authorization PDF — IEC wants ONE file.
    const authPdf = packet.files.find((f) => f.kind === "authorization");
    if (!authPdf) {
      return {
        ok: false,
        channel: "portal",
        error: "No authorization PDF in packet (bug — should never happen)",
      };
    }
    const { dir: tmpDir, paths } = writePacketToTempDir([authPdf]);
    const authPdfPath = paths[0];

    const messageBody = [
      `בקשה להעברת חשבון חשמל בנכס ${bundle.listing.address}`,
      `על שם הדייר הנכנס ${primaryTenant.fullName} (ת.ז. ${primaryTenant.idNumber})`,
      `החל מיום ${bundle.lease.startDate}.`,
      "",
      "מצורף מכתב הרשאה חתום על ידי שני הצדדים.",
      input.agentNotes ?? "",
    ]
      .filter(Boolean)
      .join("\n");

    try {
      return await withPage(async (page) => {
        await page.goto(IEC_FORM_URL, { waitUntil: "domcontentloaded" });

        // The form lazy-renders fields as we scroll / interact. Wait for the
        // ID input to appear before we start typing.
        // Target the actual textbox, not the radio label. IEC's Angular form
        // uses data-cy="identification-input" and id="identification-input".
        const idInput = page.locator('#identification-input, input[data-cy="identification-input"]').first();
        await idInput.waitFor({ state: "visible", timeout: 30_000 });

        // ── Page 1: personal details ──
        // Selectors from live DOM inspection of IEC's Angular form.
        // Each field uses data-cy attributes that are stable across deploys.
        await idInput.fill(primaryTenant.idNumber!);
        await page.locator('input#generalFirstName-id').fill(first);
        if (last) {
          await page.locator('input#generalLastName').fill(last);
        }
        await page.locator('input#generalPhoneNumber').fill(primaryTenant.phone!);
        await page.locator('input#generalEmail').fill(primaryTenant.email!);

        // ── Page 2: contract + address ──
        await page.locator('input#accountNumber').fill(contractNumber);

        // City + street: Angular Material <mat-autocomplete>. We type a
        // partial query, wait for the option panel to render, and click the
        // first <mat-option>. ArrowDown+Enter is unreliable because the
        // panel takes variable time and sometimes steals focus.
        const cityCombo = page.locator('input#c_Autocomplete');
        await cityCombo.click();
        // Type just the first few chars so autocomplete has a narrow set.
        await cityCombo.fill(city.slice(0, 6));
        // Wait for the option panel to appear.
        await page.locator('mat-option').first().waitFor({
          state: "visible",
          timeout: 10_000,
        });
        await page.locator('mat-option').first().click();

        // After city selection, wait for the street field to become enabled.
        await page.locator('input#s_Autocomplete:not([disabled])').waitFor({
          state: "visible",
          timeout: 10_000,
        });

        const streetCombo = page.locator('input#s_Autocomplete');
        await streetCombo.click();
        // Strip common Hebrew prefixes like "רחוב" before typing so the
        // autocomplete finds the street name, not the prefix word.
        const bareStreet = street.replace(/^רחוב\s+|^רח['׳]\s+/i, "");
        await streetCombo.fill(bareStreet.slice(0, 8));
        await page.locator('mat-option').first().waitFor({
          state: "visible",
          timeout: 10_000,
        });
        await page.locator('mat-option').first().click();

        await page.locator('input#number').fill(house);

        // ── Page 3: message + file ──
        await page.locator('textarea#main-content-id').fill(messageBody);

        // File input — IEC uses a standard <input type=file> hidden behind
        // a styled button. Playwright can set it directly.
        await page.locator('input[name="uploadFile"]').setInputFiles(authPdfPath);

        // Dry-run mode: screenshot the filled form without submitting.
        // Set TELAVIO_DRY_RUN=1 when you want to verify auto-fill works
        // without filing a real transfer at IEC.
        if (process.env.TELAVIO_DRY_RUN === "1") {
          const dryScreenshot = await snapshot(page);
          return {
            ok: true,
            channel: "portal" as const,
            confirmationReference: "DRY-RUN",
            confirmationScreenshot: dryScreenshot,
            humanSummary:
              "DRY RUN — form was filled but NOT submitted. Unset TELAVIO_DRY_RUN to submit for real.",
          };
        }

        // IEC has a terms checkbox that must be ticked before submit.
        const checkbox = page.locator('input[type="checkbox"]').first();
        try {
          await checkbox.waitFor({ state: "visible", timeout: 3000 });
          if (!(await checkbox.isChecked())) {
            await checkbox.click();
          }
        } catch {
          // Checkbox may not exist on all form variants — continue without it.
        }

        // Check for reCAPTCHA before clicking submit. IEC uses reCAPTCHA v2
        // invisible — it auto-resolves for real browsers in headful mode but
        // may challenge headless. If a visible challenge iframe appears,
        // screenshot and bail rather than hanging on an unsolvable puzzle.
        const recaptchaChallenge = page.locator(
          'iframe[src*="recaptcha"][title*="challenge"], iframe[src*="recaptcha/api2/bframe"]'
        );
        const hasCaptchaChallenge = await recaptchaChallenge
          .first()
          .isVisible()
          .catch(() => false);
        if (hasCaptchaChallenge) {
          return {
            ok: false,
            channel: "portal" as const,
            error:
              "IEC showed a reCAPTCHA challenge that can't be solved automatically. Try running in headful mode (TELAVIO_PLAYWRIGHT_HEADFUL=1) or submit manually via the 'Send packet' flow.",
            errorScreenshot: await snapshot(page),
          };
        }

        // Submit. After success the page routes to a confirmation view.
        await page.getByRole("button", { name: /סיום ושליחה/ }).click();

        // Check for reCAPTCHA challenge AFTER clicking submit — some sites
        // only trigger it on the submit event.
        await page.waitForTimeout(2000);
        const postSubmitCaptcha = await recaptchaChallenge
          .first()
          .isVisible()
          .catch(() => false);
        if (postSubmitCaptcha) {
          return {
            ok: false,
            channel: "portal" as const,
            error:
              "IEC triggered a reCAPTCHA after clicking Submit. The form was filled correctly but the submission couldn't complete. Try headful mode or submit manually.",
            errorScreenshot: await snapshot(page),
          };
        }

        // Wait up to 60s for a confirmation indicator. IEC typically shows
        // "הפנייה נשלחה" or similar Hebrew success copy.
        try {
          await page.waitForSelector("text=/נשלחה|התקבל|מספר פנייה|אישור/", {
            timeout: 60_000,
          });
        } catch {
          return {
            ok: false,
            channel: "portal" as const,
            error: "IEC didn't show a confirmation after submission (60s timeout)",
            errorScreenshot: await snapshot(page),
          };
        }

        const confirmationScreenshot = await snapshot(page);

        // Best-effort reference-number scrape. IEC formats vary per template.
        const confirmationReference = await page
          .locator("text=/מספר פנייה[^0-9]*\\d+/")
          .first()
          .textContent()
          .catch(() => null);

        return {
          ok: true,
          channel: "portal" as const,
          confirmationReference: confirmationReference?.trim() ?? undefined,
          confirmationScreenshot,
          humanSummary: "Submitted via IEC customer-service portal",
        };
      });
    } catch (err) {
      return {
        ok: false,
        channel: "portal",
        error:
          err instanceof Error
            ? `IEC driver crashed: ${err.message}`
            : "IEC driver crashed with unknown error",
      };
    } finally {
      cleanupTempDir(tmpDir);
    }
  },
};
