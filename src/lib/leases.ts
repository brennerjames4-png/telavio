/**
 * Shared helpers for the lease + utility-transfer flows.
 *
 * Lives outside the route files because both the dashboard API and the PDF
 * route need to build a consistent view of a lease (listing, tenants, utility
 * info) before they act.
 */

import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  agents,
  leaseTenants,
  leases,
  listingUtilities,
  listings,
  tenants,
  utilityTransfers,
} from "@/db/schema";
import type { UtilityPdfInput } from "@/lib/utility-pdf";

const UTILITIES = ["electricity", "water", "gas", "arnona"] as const;
export type UtilityType = (typeof UTILITIES)[number];
export const ALL_UTILITIES = UTILITIES;

/**
 * Ensure a lease has exactly one utility-transfer row per utility type.
 * Idempotent — safe to call after creation or as a back-fill.
 */
export async function ensureUtilityTransferRows(leaseId: string) {
  const existing = await db
    .select({ utility: utilityTransfers.utility })
    .from(utilityTransfers)
    .where(eq(utilityTransfers.leaseId, leaseId));

  const have = new Set(existing.map((r) => r.utility));
  const missing = UTILITIES.filter((u) => !have.has(u));
  if (missing.length === 0) return;

  await db.insert(utilityTransfers).values(
    missing.map((utility) => ({
      leaseId,
      utility,
    }))
  );
}

/**
 * Shared loader used by BOTH agent-auth'd and tenant-token'd routes.
 * The `where` clause is passed in by the caller so auth and token lookup
 * stay at the edge.
 */
async function loadLeaseBundleBy(whereClause: ReturnType<typeof eq>) {
  const [row] = await db
    .select({
      lease: leases,
      listing: listings,
      utilities: listingUtilities,
      agent: agents,
    })
    .from(leases)
    .innerJoin(listings, eq(listings.id, leases.listingId))
    .innerJoin(agents, eq(agents.id, leases.agentId))
    .leftJoin(listingUtilities, eq(listingUtilities.listingId, leases.listingId))
    .where(whereClause)
    .limit(1);

  if (!row) return null;

  const leaseTenantRows = await db
    .select({
      tenant: tenants,
      isPrimary: leaseTenants.isPrimary,
    })
    .from(leaseTenants)
    .innerJoin(tenants, eq(tenants.id, leaseTenants.tenantId))
    .where(eq(leaseTenants.leaseId, row.lease.id));

  const transfers = await db
    .select()
    .from(utilityTransfers)
    .where(eq(utilityTransfers.leaseId, row.lease.id));

  // Primary first, stable order otherwise.
  leaseTenantRows.sort((a, b) => {
    if (a.isPrimary === b.isPrimary) return 0;
    return a.isPrimary ? -1 : 1;
  });

  return {
    lease: row.lease,
    listing: row.listing,
    utilities: row.utilities,
    agent: row.agent,
    tenants: leaseTenantRows,
    transfers,
  };
}

/** Agent-scoped lookup. Returns null if the lease isn't owned by the agent. */
export async function loadLeaseBundle(leaseId: string, agentId: string) {
  return loadLeaseBundleBy(
    and(eq(leases.id, leaseId), eq(leases.agentId, agentId))!
  );
}

/** Token-scoped lookup for the public tenant portal. */
export async function loadLeaseBundleByToken(token: string) {
  return loadLeaseBundleBy(eq(leases.tenantAccessToken, token));
}

/** Token-scoped lookup for the public landlord portal. */
export async function loadLeaseBundleByLandlordToken(token: string) {
  return loadLeaseBundleBy(eq(leases.landlordAccessToken, token));
}

export type LeaseBundle = NonNullable<
  Awaited<ReturnType<typeof loadLeaseBundle>>
>;

/**
 * Translate a lease bundle + utility type into the shape the PDF generator
 * wants. Centralised so the agent-auth'd and tenant-token'd PDF routes never
 * drift apart.
 */
export function assembleUtilityPdfInput(
  bundle: LeaseBundle,
  utility: UtilityType
): UtilityPdfInput {
  const { lease, listing, utilities, agent, tenants: leaseTenantRows } = bundle;
  const transfer = bundle.transfers.find((t) => t.utility === utility);

  let providerLabel: string | null = null;
  let accountNumber: string | null = null;
  let meterNumber: string | null = null;

  if (utilities) {
    switch (utility) {
      case "electricity":
        providerLabel = electricityProviderLabel(utilities.electricityProvider);
        accountNumber = utilities.electricityAccountNumber;
        meterNumber = utilities.electricityMeterNumber;
        break;
      case "water":
        providerLabel = utilities.waterCorporation;
        accountNumber = utilities.waterAccountNumber;
        meterNumber = utilities.waterMeterNumber;
        break;
      case "gas":
        providerLabel = gasProviderLabel(utilities.gasProvider);
        accountNumber = utilities.gasAccountNumber;
        break;
      case "arnona":
        providerLabel = utilities.municipalityHe;
        accountNumber = utilities.arnonaAccountNumber;
        break;
    }
  }

  const apartmentBits: string[] = [];
  if (listing.floor != null) apartmentBits.push(`קומה ${listing.floor}`);
  const apartmentLabel = apartmentBits.length ? apartmentBits.join(", ") : null;

  return {
    utility,
    propertyAddress: listing.address,
    propertyNeighborhood: listing.neighborhood,
    propertyApartmentLabel: apartmentLabel,
    municipalityHe: utilities?.municipalityHe ?? null,
    outgoingName: utilities?.currentPayerName ?? agent.name,
    outgoingIdNumber: utilities?.currentPayerIdNumber ?? null,
    outgoingPhone: utilities?.currentPayerPhone ?? agent.phone,
    incomingTenants: leaseTenantRows.map((row) => ({
      fullName: row.tenant.fullName,
      idNumber: row.tenant.idNumber,
      phone: row.tenant.phone,
      email: row.tenant.email,
    })),
    effectiveDate: lease.startDate,
    providerLabel,
    accountNumber,
    meterNumber,
    handoverMeterReading: transfer?.handoverMeterReading ?? null,
    incomingSignaturePng: transfer?.tenantSignaturePng ?? null,
    incomingSignedAt: transfer?.tenantSignedAt ?? null,
    outgoingSignaturePng: transfer?.landlordSignaturePng ?? null,
    outgoingSignedAt: transfer?.landlordSignedAt ?? null,
    agentName: agent.name,
    agentPhone: agent.phone,
  };
}

/** Map an electricity provider enum to its Hebrew display name. */
export function electricityProviderLabel(
  key: string | null | undefined
): string | null {
  if (!key) return null;
  const map: Record<string, string> = {
    iec: "חברת החשמל לישראל",
    electra_power: "אלקטרה פאוור",
    cellcom_energy: "סלקום אנרג׳י",
    pazgas_energy: "פזגז אנרגיה",
    hot_energy: "HOT אנרגיה",
    amisragas_energy: "אמישראגז אנרגיה",
    bezeq_energy: "בזק אנרגיה",
    partner_energy: "פרטנר אנרגיה",
    other: "אחר",
  };
  return map[key] ?? key;
}

/** Map a gas provider enum to its Hebrew display name. */
export function gasProviderLabel(
  key: string | null | undefined
): string | null {
  if (!key) return null;
  const map: Record<string, string> = {
    pazgas: "פזגז",
    amisragas: "אמישראגז",
    supergas: "סופרגז",
    dorgas: "דורגז",
    other: "אחר",
  };
  return map[key] ?? key;
}
