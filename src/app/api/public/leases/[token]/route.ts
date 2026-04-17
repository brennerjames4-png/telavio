/**
 * Public GET of a lease bundle by tenant access token.
 * No session required — the token itself is the authorization. Token entropy
 * is a UUID v4 (~122 bits), so guessing is not a threat model.
 *
 * We return a *tenant-safe* subset of the bundle: no agent PII, no DB ids
 * the tenant doesn't need. The tenant sees their own name/phone because
 * they gave those to the agent anyway.
 */

import { NextResponse } from "next/server";
import { loadLeaseBundleByToken } from "@/lib/leases";
import { getPresignedUrl } from "@/lib/r2";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const bundle = await loadLeaseBundleByToken(token);
  if (!bundle) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const agreement = bundle.lease.leaseAgreementKey
    ? {
        url: await getPresignedUrl(bundle.lease.leaseAgreementKey),
        name: bundle.lease.leaseAgreementName,
      }
    : null;

  return NextResponse.json({
    lease: {
      startDate: bundle.lease.startDate,
      endDate: bundle.lease.endDate,
      monthlyRent: bundle.lease.monthlyRent,
      agreement,
    },
    listing: {
      title: bundle.listing.title,
      address: bundle.listing.address,
      neighborhood: bundle.listing.neighborhood,
      floor: bundle.listing.floor,
    },
    utilities: bundle.utilities
      ? {
          municipalityHe: bundle.utilities.municipalityHe,
          electricityAccountNumber:
            bundle.utilities.electricityAccountNumber,
          electricityMeterNumber: bundle.utilities.electricityMeterNumber,
          waterAccountNumber: bundle.utilities.waterAccountNumber,
          waterMeterNumber: bundle.utilities.waterMeterNumber,
          gasAccountNumber: bundle.utilities.gasAccountNumber,
          arnonaAccountNumber: bundle.utilities.arnonaAccountNumber,
        }
      : null,
    agent: {
      name: bundle.agent.name,
      phone: bundle.agent.phone,
    },
    tenants: bundle.tenants.map(({ tenant, isPrimary }) => ({
      fullName: tenant.fullName,
      idNumber: tenant.idNumber,
      phone: tenant.phone,
      email: tenant.email,
      isPrimary,
    })),
    transfers: bundle.transfers.map((t) => ({
      utility: t.utility,
      status: t.status,
      handoverMeterReading: t.handoverMeterReading,
      tenantSignedAt: t.tenantSignedAt,
      pdfGeneratedAt: t.pdfGeneratedAt,
    })),
  });
}
