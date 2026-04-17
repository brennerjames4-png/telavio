/**
 * Known provider email addresses and submission channels per utility.
 *
 * Kept small and honest: Israeli utilities overwhelmingly prefer their online
 * portals. Email addresses here are the customer-service inboxes that accept
 * transfer-of-ownership paperwork in practice; a few utilities have no such
 * inbox and must be done through the portal. The UI surfaces this difference
 * by showing a provider email when we have one, and a "portal only" note when
 * we don't.
 *
 * Gas is the one utility where email is genuinely the primary channel; the
 * others are "email us the paperwork as a backup" inboxes.
 */

import type { UtilityType } from "@/lib/leases";

export interface ProviderEmailTarget {
  /** Display name used in the UI. */
  label: string;
  /** Recipient email address. */
  email: string;
  /** If true, the provider explicitly prefers its online form — email is a
   *  fallback, not the canonical channel. Shown as a warning in the UI. */
  portalPreferred?: boolean;
  /** Optional URL of the preferred portal, shown alongside. */
  portalUrl?: string;
  /** Hebrew note shown under the option. */
  hebrewNote?: string;
}

/**
 * Each utility gets a list of recipients the agent might want to email.
 * Ordered from most-likely-to-use → least. The first entry is the UI default.
 *
 * These are best-effort public support addresses. Providers change them;
 * treat the list as a starter, not a contract.
 */
export const PROVIDER_EMAIL_TARGETS: Record<UtilityType, ProviderEmailTarget[]> = {
  electricity: [
    {
      label: "IEC customer service",
      email: "customer@iec.co.il",
      portalPreferred: true,
      portalUrl: "https://www.iec.co.il/interaction-form/Tenant-Enter-Owner",
      hebrewNote: "חברת החשמל מעדיפה את הטופס המקוון — מייל שמור לגיבוי.",
    },
  ],
  water: [
    {
      label: "Mei Avivim (Tel Aviv)",
      email: "moked@mei-avivim.co.il",
      portalPreferred: true,
      portalUrl: "https://mei-avivim.digitalnow.co.il/changeowner.html",
      hebrewNote: "מי אביבים דורשים הגשה דרך האתר — מייל אפשרי רק במקרים חריגים.",
    },
  ],
  gas: [
    {
      label: "Pazgas customer service",
      email: "service@pazgas.co.il",
      hebrewNote: "פזגז מקבלים שינוי בעלות במייל.",
    },
    {
      label: "Amisragas customer service",
      email: "service@amisragas.co.il",
      hebrewNote: "אמישראגז — שינוי בעלות במייל.",
    },
    {
      label: "Supergas customer service",
      email: "service@supergas.co.il",
      hebrewNote: "סופרגז — שינוי בעלות במייל.",
    },
  ],
  arnona: [
    // No municipality in Israel accepts arnona transfers by email; they all
    // mandate a portal submission. We still let the agent send the packet to
    // themselves or the tenant / landlord from the modal, just with no
    // provider option pre-filled.
  ],
};
