/**
 * TelAvio's 3-layer identity model.
 *
 * Every lease has exactly three parties. Each identifies through a different
 * authentication path:
 *
 *   agent     — password account + NextAuth session (src/auth.ts)
 *   tenant    — leases.tenant_access_token (UUID v4, link-based, no password)
 *   landlord  — leases.landlord_access_token (UUID v4, link-based, no password)
 *
 * The tokens are bearer capabilities. Holding the URL is proof of identity —
 * same security model as magic-email-links in other products. Token entropy
 * is ~122 bits so guessing isn't a real threat.
 *
 * Anywhere in the app that touches the 3 parties should import the role
 * constants from here rather than hard-coding strings, so the set stays a
 * single source of truth (and TypeScript flags typos).
 */

export const PARTICIPANT_ROLES = ["agent", "tenant", "landlord"] as const;
export type ParticipantRole = (typeof PARTICIPANT_ROLES)[number];

/** Human-readable English label. */
export const ROLE_LABEL_EN: Record<ParticipantRole, string> = {
  agent: "Realtor",
  tenant: "Tenant",
  landlord: "Landlord",
};

/** Human-readable Hebrew label (used in message bubbles on tenant/landlord portals). */
export const ROLE_LABEL_HE: Record<ParticipantRole, string> = {
  agent: "מתווך",
  tenant: "דייר",
  landlord: "בעל הנכס",
};

/** Tailwind color classes per role — used to distinguish message bubbles. */
export const ROLE_COLOR: Record<
  ParticipantRole,
  { bubble: string; text: string; badge: string }
> = {
  agent: {
    bubble: "bg-indigo-500 text-white",
    text: "text-indigo-600",
    badge: "bg-indigo-50 text-indigo-700",
  },
  tenant: {
    bubble: "bg-sky-500 text-white",
    text: "text-sky-600",
    badge: "bg-sky-50 text-sky-700",
  },
  landlord: {
    bubble: "bg-amber-500 text-white",
    text: "text-amber-700",
    badge: "bg-amber-50 text-amber-700",
  },
};
