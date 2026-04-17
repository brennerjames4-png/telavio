/**
 * Public GET for the landlord (outgoing-payer) portal.
 * Returns a subset of the lease bundle from the landlord's perspective:
 *   - property + agent
 *   - new tenants (so the landlord can verify who they're handing over to)
 *   - current utility account/meter identifiers (so the landlord can correct
 *     them if the agent recorded anything wrong)
 *   - current payer fields (may be blank; the landlord fills them in)
 *   - per-utility signed-state + own meter readings
 */

import { NextResponse } from "next/server";
import { loadLeaseBundleByLandlordToken } from "@/lib/leases";
import { getPresignedUrl } from "@/lib/r2";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const bundle = await loadLeaseBundleByLandlordToken(token);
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
          currentPayerName: bundle.utilities.currentPayerName,
          currentPayerIdNumber: bundle.utilities.currentPayerIdNumber,
          currentPayerPhone: bundle.utilities.currentPayerPhone,
          currentPayerEmail: bundle.utilities.currentPayerEmail,
          electricityAccountNumber:
            bundle.utilities.electricityAccountNumber,
          electricityMeterNumber: bundle.utilities.electricityMeterNumber,
          waterAccountNumber: bundle.utilities.waterAccountNumber,
          waterMeterNumber: bundle.utilities.waterMeterNumber,
          gasAccountNumber: bundle.utilities.gasAccountNumber,
          arnonaAccountNumber: bundle.utilities.arnonaAccountNumber,
        }
      : null,
    agent: { name: bundle.agent.name, phone: bundle.agent.phone },
    incomingTenants: bundle.tenants.map(({ tenant, isPrimary }) => ({
      fullName: tenant.fullName,
      isPrimary,
    })),
    transfers: bundle.transfers.map((t) => ({
      utility: t.utility,
      status: t.status,
      handoverMeterReading: t.handoverMeterReading,
      landlordSignedAt: t.landlordSignedAt,
      tenantSignedAt: t.tenantSignedAt,
    })),
  });
}
