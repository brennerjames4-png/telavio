"use client";

/**
 * Landlord (outgoing-payer) signing portal.
 * Mirrors /rent/[token] from the landlord's side — they see who's taking over,
 * confirm or enter their own name/ID, and sign once to authorize transferring
 * all four utility accounts out of their name.
 */

import { use, useEffect, useState } from "react";
import SignaturePad from "@/components/SignaturePad";
import LeaseThread from "@/components/LeaseThread";

type UtilityType = "electricity" | "water" | "gas" | "arnona";

interface LandlordBundle {
  lease: {
    startDate: string;
    endDate: string | null;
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
    currentPayerName: string | null;
    currentPayerIdNumber: string | null;
    currentPayerPhone: string | null;
    currentPayerEmail: string | null;
    electricityAccountNumber: string | null;
    electricityMeterNumber: string | null;
    waterAccountNumber: string | null;
    waterMeterNumber: string | null;
    gasAccountNumber: string | null;
    arnonaAccountNumber: string | null;
  } | null;
  agent: { name: string; phone: string | null };
  incomingTenants: { fullName: string; isPrimary: boolean }[];
  transfers: {
    utility: UtilityType;
    status: string;
    handoverMeterReading: string | null;
    landlordSignedAt: string | null;
    tenantSignedAt: string | null;
  }[];
}

const UTILITY_LABELS: Record<UtilityType, { he: string; emoji: string }> = {
  electricity: { he: "חשמל", emoji: "⚡️" },
  water: { he: "מים", emoji: "💧" },
  gas: { he: "גז", emoji: "🔥" },
  arnona: { he: "ארנונה", emoji: "🏛" },
};

export default function LandlordPortalPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const [bundle, setBundle] = useState<LandlordBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [signedOk, setSignedOk] = useState(false);

  // Landlord-provided details (may be pre-filled from current listing utilities)
  const [fullName, setFullName] = useState("");
  const [idNumber, setIdNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await fetch(`/api/public/landlord/${token}`);
      if (!active) return;
      if (!res.ok) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      const data = (await res.json()) as LandlordBundle;
      setBundle(data);
      setFullName(data.utilities?.currentPayerName ?? "");
      setIdNumber(data.utilities?.currentPayerIdNumber ?? "");
      setPhone(data.utilities?.currentPayerPhone ?? "");
      setEmail(data.utilities?.currentPayerEmail ?? "");
      setSignedOk(data.transfers.every((t) => t.landlordSignedAt));
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [token]);

  const handleSubmit = async (signaturePng: string) => {
    if (!fullName.trim()) {
      alert("Please enter your full name first.");
      return;
    }
    setSubmitting(true);
    const res = await fetch(`/api/public/landlord/${token}/sign`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        signaturePng,
        landlord: {
          fullName: fullName.trim(),
          idNumber: idNumber.trim() || undefined,
          phone: phone.trim() || undefined,
          email: email.trim() || undefined,
        },
      }),
    });
    setSubmitting(false);
    if (res.ok) {
      setSignedOk(true);
      const updated = await fetch(`/api/public/landlord/${token}`).then((r) =>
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
            This landlord signing link may have expired or been revoked.
          </p>
        </div>
      </main>
    );
  }

  const apartmentLabel = bundle.listing.floor
    ? `קומה ${bundle.listing.floor}`
    : null;
  const primaryTenantName =
    bundle.incomingTenants.find((t) => t.isPrimary)?.fullName ??
    bundle.incomingTenants[0]?.fullName ??
    "";

  return (
    <main className="min-h-screen bg-gradient-to-b from-amber-50 via-white to-white pb-20">
      <div className="max-w-xl mx-auto px-4 pt-8">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-gray-900 text-white font-bold mb-3 text-lg">
            TA
          </div>
          <h1
            className="text-[22px] font-bold text-gray-900"
            style={{ letterSpacing: "-0.02em" }}
          >
            {signedOk ? "תודה!" : "אישור העברת חשבונות"}
          </h1>
          <p className="text-[14px] text-gray-500 mt-1">
            {signedOk
              ? "Your signature has been recorded on all four authorizations."
              : "As the current utility-account holder, sign once to authorize the transfer to the new tenant."}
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
          <div className="mt-3 pt-3 border-t border-gray-100">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-400 mb-1">
              New tenant
            </div>
            <div className="text-[13px] font-semibold text-gray-900">
              {primaryTenantName}
              {bundle.incomingTenants.length > 1 && (
                <span className="text-[11px] text-gray-400 font-medium ml-2">
                  + {bundle.incomingTenants.length - 1} co-tenant
                  {bundle.incomingTenants.length > 2 ? "s" : ""}
                </span>
              )}
            </div>
            <div className="text-[12px] text-gray-400 mt-2">
              Transfer effective{" "}
              <span className="font-semibold text-gray-700">
                {bundle.lease.startDate}
              </span>
            </div>
            {bundle.lease.agreement && (
              <div className="mt-3">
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
        </div>

        {/* Utility summary */}
        <div className="rounded-3xl border border-gray-100 bg-white p-5 mb-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-400 mb-3">
            Accounts being transferred out of your name
          </div>
          <div className="space-y-2">
            {bundle.transfers.map((t) => {
              const meta = UTILITY_LABELS[t.utility];
              const signed = !!t.landlordSignedAt;
              return (
                <div
                  key={t.utility}
                  className="flex items-center justify-between py-2 border-b border-gray-50 last:border-b-0"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{meta.emoji}</span>
                    <span className="text-[13px] font-semibold text-gray-900">
                      {meta.he}
                    </span>
                  </div>
                  {signed ? (
                    <span className="text-[11px] font-semibold text-emerald-700">
                      ✓ נחתם
                    </span>
                  ) : (
                    <span className="text-[11px] text-gray-400">
                      Awaiting signature
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {!signedOk ? (
          <div className="rounded-3xl border border-gray-100 bg-white p-5">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-400 mb-3">
              Your details
            </div>
            <div className="space-y-3 mb-5">
              <div>
                <label className="block text-[12px] font-semibold text-gray-600 mb-1">
                  Full name (as on your ID)
                </label>
                <input
                  type="text"
                  dir="rtl"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="שם מלא"
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-[13px] focus:border-gray-900 focus:outline-none"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-semibold text-gray-600 mb-1">
                    ת.ז. (optional)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={9}
                    value={idNumber}
                    onChange={(e) => setIdNumber(e.target.value)}
                    placeholder="9 digits"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-[13px] focus:border-gray-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-gray-600 mb-1">
                    Phone (optional)
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="050-…"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-[13px] focus:border-gray-900 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-gray-600 mb-1">
                  Email (optional — lets the agent send you record copies)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-[13px] focus:border-gray-900 focus:outline-none"
                />
              </div>
            </div>

            <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-400 mb-2">
              Your signature
            </div>
            <p className="text-[13px] text-gray-600 mb-3">
              חתימה אחת תחול על כל ארבעת אישורי ההעברה. By signing below you
              authorize {bundle.agent.name} to submit the transfer of all four
              utility accounts from your name to{" "}
              <strong>{primaryTenantName}</strong> effective{" "}
              <strong>{bundle.lease.startDate}</strong>.
            </p>
            <SignaturePad
              disabled={submitting || !fullName.trim()}
              onSubmit={handleSubmit}
              submitting={submitting}
              submitLabel="Authorize transfer"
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
              Transfer authorized
            </div>
            <p className="text-[12px] text-emerald-800 mb-3">
              {bundle.agent.name} will complete the handover. You can close
              this tab.
            </p>
            <div className="text-[11px] text-emerald-700">
              <span className="font-semibold">Your copies:</span>{" "}
              {bundle.transfers.map((t, i) => (
                <span key={t.utility}>
                  <a
                    href={`/api/public/landlord/${token}/transfers/${t.utility}/pdf`}
                    target="_blank"
                    rel="noopener"
                    className="underline hover:no-underline"
                  >
                    {UTILITY_LABELS[t.utility].he}
                  </a>
                  {i < bundle.transfers.length - 1 && " • "}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Shared 3-party thread */}
        <div className="mt-6">
          <LeaseThread
            apiBase={`/api/public/landlord/${token}/messages`}
            viewerRole="landlord"
            compact
          />
        </div>
      </div>
    </main>
  );
}
