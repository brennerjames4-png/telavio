"use client";

/**
 * Public tenant portal. Given a lease access token, the tenant:
 *   1. Sees the property + what they're authorizing
 *   2. Optionally fills in handover meter readings
 *   3. Signs once on the canvas
 *   4. Gets 4 PDF download links with their signature embedded
 *
 * No authentication — the token itself is the capability. Do not add any
 * tenant PII to this page that didn't already come from the agent.
 */

import { use, useEffect, useState } from "react";
import SignaturePad from "@/components/SignaturePad";
import LeaseThread from "@/components/LeaseThread";

type UtilityType = "electricity" | "water" | "gas" | "arnona";

interface PublicBundle {
  lease: {
    startDate: string;
    endDate: string | null;
    monthlyRent: number | null;
    agreement: { url: string; name: string | null } | null;
  };
  listing: {
    title: string;
    address: string;
    neighborhood: string | null;
    floor: number | null;
  };
  utilities: {
    municipalityHe: string | null;
    electricityAccountNumber: string | null;
    electricityMeterNumber: string | null;
    waterAccountNumber: string | null;
    waterMeterNumber: string | null;
    gasAccountNumber: string | null;
    arnonaAccountNumber: string | null;
  } | null;
  agent: { name: string; phone: string | null };
  tenants: {
    fullName: string;
    idNumber: string | null;
    phone: string | null;
    email: string | null;
    isPrimary: boolean;
  }[];
  transfers: {
    utility: UtilityType;
    status: string;
    handoverMeterReading: string | null;
    tenantSignedAt: string | null;
  }[];
}

const UTILITY_LABELS: Record<
  UtilityType,
  { he: string; en: string; emoji: string }
> = {
  electricity: { he: "חשמל", en: "Electricity", emoji: "⚡️" },
  water: { he: "מים", en: "Water", emoji: "💧" },
  gas: { he: "גז", en: "Gas", emoji: "🔥" },
  arnona: { he: "ארנונה", en: "Arnona", emoji: "🏛" },
};

export default function TenantPortalPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const [bundle, setBundle] = useState<PublicBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [signedOk, setSignedOk] = useState(false);

  const [meters, setMeters] = useState<{
    electricity: string;
    water: string;
    gas: string;
  }>({ electricity: "", water: "", gas: "" });

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await fetch(`/api/public/leases/${token}`);
      if (!active) return;
      if (!res.ok) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      const data = (await res.json()) as PublicBundle;
      setBundle(data);
      // Pre-populate meter inputs if the agent already recorded them.
      setMeters({
        electricity:
          data.transfers.find((t) => t.utility === "electricity")
            ?.handoverMeterReading ?? "",
        water:
          data.transfers.find((t) => t.utility === "water")
            ?.handoverMeterReading ?? "",
        gas:
          data.transfers.find((t) => t.utility === "gas")
            ?.handoverMeterReading ?? "",
      });
      setSignedOk(data.transfers.every((t) => t.tenantSignedAt));
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [token]);

  const handleSubmit = async (signaturePng: string) => {
    setSubmitting(true);
    const res = await fetch(`/api/public/leases/${token}/sign`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ signaturePng, meters }),
    });
    setSubmitting(false);
    if (res.ok) {
      setSignedOk(true);
      // Refresh so the "signed" state propagates.
      const updated = await fetch(`/api/public/leases/${token}`).then((r) =>
        r.json()
      );
      setBundle(updated);
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <div className="text-sm text-gray-400">Loading…</div>
      </main>
    );
  }
  if (notFound || !bundle) {
    return (
      <main className="min-h-screen flex items-center justify-center px-4">
        <div className="text-center">
          <div className="text-4xl mb-3">🔗</div>
          <h1 className="text-lg font-bold text-gray-900 mb-1">
            Link not found
          </h1>
          <p className="text-[13px] text-gray-500">
            This signing link may have expired or been revoked. Ask your agent
            for a fresh one.
          </p>
        </div>
      </main>
    );
  }

  const primaryTenant =
    bundle.tenants.find((t) => t.isPrimary) ?? bundle.tenants[0];
  const apartmentLabel = bundle.listing.floor
    ? `קומה ${bundle.listing.floor}`
    : null;

  return (
    <main className="min-h-screen bg-gradient-to-b from-sky-50 via-white to-white pb-20">
      <div className="max-w-xl mx-auto px-4 pt-8">
        {/* Hero */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-gray-900 text-white font-bold mb-3 text-lg">
            TA
          </div>
          <h1
            className="text-[22px] font-bold text-gray-900"
            style={{ letterSpacing: "-0.02em" }}
          >
            {signedOk ? "כל הכבוד!" : `שלום ${primaryTenant?.fullName.split(" ")[0] ?? ""}`}
          </h1>
          <p className="text-[14px] text-gray-500 mt-1">
            {signedOk
              ? "All utilities are signed — the agent will forward each PDF to its provider."
              : "Sign once to transfer all utility accounts into your name."}
          </p>
        </div>

        {/* Property summary */}
        <div className="rounded-3xl border border-gray-100 bg-white p-5 mb-4 shadow-sm">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-400 mb-2">
            Property
          </div>
          <div className="text-[15px] font-bold text-gray-900">
            {bundle.listing.title}
          </div>
          <div className="text-[13px] text-gray-500">
            {bundle.listing.address}
            {apartmentLabel ? ` • ${apartmentLabel}` : ""}
          </div>
          <div className="mt-3 pt-3 border-t border-gray-100 flex justify-between text-[12px]">
            <span className="text-gray-400">Start</span>
            <span className="font-semibold text-gray-900">
              {bundle.lease.startDate}
            </span>
          </div>
          {bundle.lease.monthlyRent && (
            <div className="flex justify-between text-[12px] mt-1">
              <span className="text-gray-400">Monthly rent</span>
              <span className="font-semibold text-gray-900">
                ₪{bundle.lease.monthlyRent.toLocaleString()}
              </span>
            </div>
          )}
          {bundle.lease.agreement && (
            <div className="mt-3 pt-3 border-t border-gray-100">
              <a
                href={bundle.lease.agreement.url}
                target="_blank"
                rel="noopener"
                className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-indigo-600 hover:text-indigo-500"
              >
                📄 View signed lease agreement
              </a>
            </div>
          )}
        </div>

        {/* Utility cards */}
        <div className="space-y-3 mb-6">
          {bundle.transfers.map((t) => {
            const meta = UTILITY_LABELS[t.utility];
            const signed = !!t.tenantSignedAt;
            const meterValue =
              t.utility === "arnona"
                ? null
                : meters[t.utility as "electricity" | "water" | "gas"];
            return (
              <div
                key={t.utility}
                className="rounded-2xl border border-gray-100 bg-white p-4"
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{meta.emoji}</span>
                    <div>
                      <div className="text-[14px] font-bold text-gray-900">
                        {meta.he}
                      </div>
                      <div className="text-[11px] text-gray-400">{meta.en}</div>
                    </div>
                  </div>
                  {signed ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
                      ✓ Signed
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-gray-100 text-gray-500 text-[11px] font-semibold">
                      Awaiting signature
                    </span>
                  )}
                </div>

                {/* Per-utility meter reading input */}
                {t.utility !== "arnona" && (
                  <div className="mt-3">
                    <label className="block text-[11px] font-semibold text-gray-500 mb-1">
                      Meter reading today (optional)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={meterValue ?? ""}
                      onChange={(e) =>
                        setMeters((m) => ({
                          ...m,
                          [t.utility]: e.target.value,
                        }))
                      }
                      disabled={signedOk}
                      placeholder="e.g. 48321"
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 text-[13px] focus:border-gray-900 focus:outline-none disabled:bg-gray-50 disabled:text-gray-500"
                    />
                  </div>
                )}

                {signed && (
                  <a
                    href={`/api/public/leases/${token}/transfers/${t.utility}/pdf`}
                    target="_blank"
                    rel="noopener"
                    className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-semibold text-indigo-600 hover:text-indigo-500"
                  >
                    Download signed PDF →
                  </a>
                )}
              </div>
            );
          })}
        </div>

        {/* Signature pad */}
        {!signedOk ? (
          <div className="rounded-3xl border border-gray-100 bg-white p-5">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-400 mb-2">
              Your signature
            </div>
            <p className="text-[13px] text-gray-600 mb-3">
              חתום/י כאן — חתימה אחת תחול על כל ארבעת הטפסים. By signing below
              you authorize the transfer of all four utility accounts to your
              name, effective <strong>{bundle.lease.startDate}</strong>.
            </p>
            <SignaturePad
              disabled={submitting}
              onSubmit={handleSubmit}
              submitting={submitting}
              submitLabel="Sign all four forms"
            />
            <p className="text-[11px] text-gray-400 mt-3 text-center">
              Agent: {bundle.agent.name}
              {bundle.agent.phone ? ` • ${bundle.agent.phone}` : ""}
            </p>
          </div>
        ) : (
          <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-5 text-center">
            <div className="text-3xl mb-2">✅</div>
            <div className="text-[14px] font-bold text-emerald-900 mb-1">
              All four utilities signed
            </div>
            <p className="text-[12px] text-emerald-800">
              {bundle.agent.name} will send each PDF to its utility provider.
              You can close this tab.
            </p>
          </div>
        )}

        {/* Shared 3-party thread */}
        <div className="mt-6">
          <LeaseThread
            apiBase={`/api/public/leases/${token}/messages`}
            viewerRole="tenant"
            compact
          />
        </div>
      </div>
    </main>
  );
}

