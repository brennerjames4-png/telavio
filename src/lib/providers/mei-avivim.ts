/**
 * Mei Avivim (Tel Aviv water) portal submission driver.
 *
 * Portal URL: https://mei-avivim.digitalnow.co.il/changeowner.html
 *
 * Three-step wizard with URL-hash routing:
 *   /welcome  → contract # + address + incoming/outgoing
 *   /details  → personal info + ID photo upload
 *   /documents → lease contract + water meter photo + signature/submit
 *
 * The driver feeds inputs from the lease bundle + the submission packet:
 *   - tenant ID, name, phone, email              → personal info
 *   - listing address (street/house/apt parsed)  → welcome page
 *   - listing_utilities.water_account_number     → contract number
 *   - packet lease_agreement file                → lease contract upload
 *   - thread attachments tagged "water" (or null) that look like images
 *     → water meter photo + additional ID photos
 *
 * Strict about inputs: refuses to launch a browser if any required piece is
 * missing, returning an actionable error.
 */

import { MEI_AVIVIM_URL } from "./mei-avivim.config";
import {
  cleanupTempDir,
  snapshot,
  withPage,
  writePacketToTempDir,
} from "./playwright-utils";
import { parseAddress } from "./iec";
import type { DriverInput, DriverResult, ProviderDriver } from "./types";
import type { PacketFile } from "@/lib/submission-packet";

/** First image attachment in the packet that's tagged for water (or untagged = "for all"). */
function firstWaterImage(files: PacketFile[]): PacketFile | undefined {
  return files.find(
    (f) => f.kind === "thread-photo" && f.contentType.startsWith("image/")
  );
}

export const meiAvivimDriver: ProviderDriver = {
  label: "מי אביבים (Mei Avivim)",
  channel: "portal",
  available: true,
  async submit(input: DriverInput): Promise<DriverResult> {
    const { bundle, packet } = input;

    // ── Validate required data first ──
    const primaryTenant =
      bundle.tenants.find((t) => t.isPrimary)?.tenant ??
      bundle.tenants[0]?.tenant;
    if (!primaryTenant) {
      return { ok: false, channel: "portal", error: "No tenant on the lease" };
    }
    if (!primaryTenant.idNumber) {
      return {
        ok: false,
        channel: "portal",
        error: "Primary tenant needs a valid Israeli ID (ת.ז.)",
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

    const contract = bundle.utilities?.waterAccountNumber;
    if (!contract) {
      return {
        ok: false,
        channel: "portal",
        error:
          "Missing Mei Avivim contract number on the listing (listing_utilities.water_account_number)",
      };
    }

    const { street, house, city } = parseAddress(bundle.listing.address);
    if (!street || !house) {
      return {
        ok: false,
        channel: "portal",
        error: `Listing address "${bundle.listing.address}" couldn't be parsed into street + house`,
      };
    }
    if (city && !/תל\s*אביב|tel\s*aviv/i.test(city)) {
      return {
        ok: false,
        channel: "portal",
        error: `Mei Avivim only serves Tel Aviv — this listing is in "${city}"`,
      };
    }

    // Apartment is optional on the form — if the listing doesn't specify,
    // we leave the field blank.
    const apartment =
      bundle.listing.floor != null ? String(bundle.listing.floor) : "";

    // Name split (first token → first; rest → last). Hebrew names are
    // typically two tokens; multi-token get joined with a space.
    const [firstName, ...lastParts] = primaryTenant.fullName.trim().split(/\s+/);
    const lastName = lastParts.join(" ") || firstName; // last name is required

    // ── Find the files we need in the packet ──
    const authLetter = packet.files.find((f) => f.kind === "authorization");
    const leaseAgreement = packet.files.find((f) => f.kind === "lease-agreement");
    const waterImage = firstWaterImage(packet.files);

    if (!authLetter) {
      return {
        ok: false,
        channel: "portal",
        error: "No authorization PDF in packet (bug)",
      };
    }
    if (!leaseAgreement) {
      return {
        ok: false,
        channel: "portal",
        error:
          "Mei Avivim requires the signed lease agreement PDF — upload it on the lease first",
      };
    }
    if (!waterImage) {
      return {
        ok: false,
        channel: "portal",
        error:
          "Mei Avivim requires a water-meter photo — tenant should upload one to the thread (tag: water)",
      };
    }

    // Spill the files we'll feed to Mei Avivim's <input type=file> to a temp
    // directory. Authorization + ID-scan-equivalent go on step 2; lease
    // agreement + meter go on step 3.
    const filesToWrite: PacketFile[] = [authLetter, leaseAgreement, waterImage];
    const { dir: tmpDir, paths } = writePacketToTempDir(filesToWrite);
    const [authPath, leasePath, waterPath] = paths;

    try {
      return await withPage(async (page) => {
        await page.goto(MEI_AVIVIM_URL, { waitUntil: "domcontentloaded" });

        // ─── Step 0: /welcome ───
        const contractInput = page.getByLabel(/מספר חשבון חוזה/);
        await contractInput.waitFor({ state: "visible", timeout: 30_000 });
        await contractInput.fill(contract);

        // Street: autocomplete combobox. Type, wait, pick first suggestion.
        const streetCombo = page.getByLabel(/רחוב/);
        await streetCombo.click();
        // Strip common Hebrew street prefix for better autocomplete matching.
        const bareStreet = street.replace(/^רחוב\s+|^רח['׳]\s+/, "");
        await streetCombo.fill(bareStreet);
        await page.waitForTimeout(800);
        await page.keyboard.press("ArrowDown");
        await page.keyboard.press("Enter");

        await page.getByLabel(/מספר בית/).fill(house);
        if (apartment) {
          await page.getByLabel(/דירה/).fill(apartment);
        }

        // "נכנסים" radio (incoming)
        await page.getByRole("radio", { name: /נכנסים/ }).click();

        await page.getByRole("button", { name: /לשלב הבא/ }).click();

        // ─── Step 1: /details ───
        try {
          await page.waitForURL(/#\/details/, { timeout: 15_000 });
        } catch {
          // Form validation likely blocked the transition. Capture what
          // went wrong so the agent sees the error.
          return {
            ok: false,
            channel: "portal" as const,
            error:
              "Mei Avivim didn't advance past step 1 — likely the contract number was rejected or address not found in their system. See the screenshot for the error visible on their page.",
            errorScreenshot: await snapshot(page),
          };
        }

        // Default "אדם פרטי" (individual) is already selected; we don't
        // change it. If we ever need to support businesses, toggle here.

        await page.getByPlaceholder(/שם פרטי/).fill(firstName);
        await page.getByPlaceholder(/שם משפחה/).fill(lastName);
        await page.getByPlaceholder(/תעודת זהות/).fill(primaryTenant.idNumber!);
        await page.getByPlaceholder(/טלפון נייד/).fill(primaryTenant.phone!);
        await page.getByPlaceholder(/כתובת אימייל|אימייל/).fill(primaryTenant.email!);

        // ID-photo upload — the authorization letter doubles as our "ID
        // evidence" bundle since it contains both signatures + ID numbers.
        const idFileInput = page.locator('input[type="file"]').first();
        await idFileInput.setInputFiles(authPath);

        await page.getByRole("button", { name: /לשלב הבא/ }).click();

        // ─── Step 2: /documents ───
        try {
          await page.waitForURL(/#\/documents|#\/upload|#\/files/, {
            timeout: 15_000,
          });
        } catch {
          return {
            ok: false,
            channel: "portal" as const,
            error:
              "Mei Avivim didn't advance past step 2 (personal details) — the tenant ID may have failed check-digit validation, or a required field was rejected. See screenshot.",
            errorScreenshot: await snapshot(page),
          };
        }

        // Mei Avivim's document step asks for lease agreement + meter photo.
        // We fill every visible <input type=file> with what we have.
        const fileInputs = page.locator('input[type="file"]');
        const count = await fileInputs.count();
        if (count >= 1) await fileInputs.nth(0).setInputFiles(leasePath);
        if (count >= 2) await fileInputs.nth(1).setInputFiles(waterPath);

        // Dry-run mode: screenshot the filled form without submitting.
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

        await page.getByRole("button", { name: /לשלב הבא|שליחה|סיום/ }).click();

        // ─── Submit + success ───
        try {
          await page.waitForSelector(
            "text=/התקבלה|הבקשה נשלחה|תודה|מספר פנייה|אישור/",
            { timeout: 60_000 }
          );
        } catch {
          return {
            ok: false,
            channel: "portal" as const,
            error:
              "Mei Avivim didn't show a confirmation within 60s — the final step may have a validation error or a captcha. See screenshot.",
            errorScreenshot: await snapshot(page),
          };
        }

        const confirmationScreenshot = await snapshot(page);
        const confirmationReference = await page
          .locator("text=/מספר\\s*פנייה[^0-9]*\\d+|מספר\\s*בקשה[^0-9]*\\d+/")
          .first()
          .textContent()
          .catch(() => null);

        return {
          ok: true,
          channel: "portal" as const,
          confirmationReference: confirmationReference?.trim() ?? undefined,
          confirmationScreenshot,
          humanSummary: "Submitted via Mei Avivim digital-now portal",
        };
      });
    } catch (err) {
      return {
        ok: false,
        channel: "portal",
        error:
          err instanceof Error
            ? `Mei Avivim driver crashed: ${err.message}`
            : "Mei Avivim driver crashed with unknown error",
      };
    } finally {
      cleanupTempDir(tmpDir);
    }
  },
};
