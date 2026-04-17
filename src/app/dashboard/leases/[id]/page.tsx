"use client";

import { use, useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import LeaseThread from "@/components/LeaseThread";
import LeaseAgreementCard from "@/components/dashboard/LeaseAgreementCard";
import SendPacketModal from "@/components/dashboard/SendPacketModal";
import DispatchHistory from "@/components/dashboard/DispatchHistory";

type UtilityType = "electricity" | "water" | "gas" | "arnona";
type TransferStatus =
  | "pending"
  | "form_generated"
  | "submitted"
  | "confirmed"
  | "failed";

interface Tenant {
  id: string;
  fullName: string;
  idNumber: string | null;
  phone: string | null;
  email: string | null;
}

interface LeaseBundle {
  lease: {
    id: string;
    startDate: string;
    endDate: string | null;
    status: string;
    monthlyRent: number | null;
    notes: string | null;
    tenantAccessToken: string;
    landlordAccessToken: string;
  };
  listing: {
    id: string;
    title: string;
    address: string;
    neighborhood: string | null;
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
  agent: { name: string; email: string | null; phone: string | null };
  tenants: { tenant: Tenant; isPrimary: boolean }[];
  transfers: {
    id: string;
    utility: UtilityType;
    status: TransferStatus;
    handoverMeterReading: string | null;
    handoverDate: string | null;
    pdfGeneratedAt: string | null;
    tenantSignedAt: string | null;
    landlordSignedAt: string | null;
    submittedAt: string | null;
    confirmedAt: string | null;
    notes: string | null;
  }[];
}

const UTILITY_META: Record<
  UtilityType,
  { he: string; en: string; icon: ReactNode; accent: string }
> = {
  electricity: {
    he: "חשמל",
    en: "Electricity",
    accent: "from-amber-50 to-amber-100/30",
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
      </svg>
    ),
  },
  water: {
    he: "מים",
    en: "Water",
    accent: "from-sky-50 to-sky-100/30",
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 2s-6 8-6 12a6 6 0 0012 0c0-4-6-12-6-12z" />
      </svg>
    ),
  },
  gas: {
    he: "גז",
    en: "Gas",
    accent: "from-orange-50 to-orange-100/30",
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 18.657A8 8 0 016.343 7.343S7 9 9 10c0-2 .5-5 2.986-7C14 5 16.09 5.24 17 6.5c1.5 2 2 5 2 7a6.5 6.5 0 01-1.343 5.157z" />
      </svg>
    ),
  },
  arnona: {
    he: "ארנונה",
    en: "Arnona",
    accent: "from-emerald-50 to-emerald-100/30",
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 10l9-7 9 7v10a2 2 0 01-2 2H5a2 2 0 01-2-2V10z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 22V12h6v10" />
      </svg>
    ),
  },
};

const STATUS_STYLES: Record<TransferStatus, { label: string; cls: string }> = {
  pending: { label: "Pending", cls: "bg-gray-100 text-gray-600" },
  form_generated: {
    label: "Form ready",
    cls: "bg-amber-50 text-amber-700",
  },
  submitted: { label: "Submitted", cls: "bg-sky-50 text-sky-700" },
  confirmed: { label: "Confirmed", cls: "bg-emerald-50 text-emerald-700" },
  failed: { label: "Failed", cls: "bg-red-50 text-red-600" },
};

const UTILITIES: UtilityType[] = ["electricity", "water", "gas", "arnona"];

// Which utilities have a working auto-submit driver. Must match
// src/lib/providers/index.ts — UI gating lives here so the button row can be
// rendered without async work; the server re-checks availability on POST.
const AUTO_SUBMIT_READY: Record<UtilityType, { ok: boolean; label: string }> = {
  electricity: { ok: true, label: "IEC portal" },
  water: { ok: true, label: "Mei Avivim portal" },
  gas: { ok: true, label: "email → Pazgas" },
  arnona: { ok: false, label: "Tel Aviv arnona (coming soon)" },
};

export default function LeaseTransferHub({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [bundle, setBundle] = useState<LeaseBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sendModalUtility, setSendModalUtility] = useState<UtilityType | null>(
    null
  );
  const [sendModalPrefillEmail, setSendModalPrefillEmail] = useState<
    string | null
  >(null);
  // Bumped after every successful dispatch so the DispatchHistory strips
  // re-fetch without mounting their own polling.
  const [dispatchRefreshKey, setDispatchRefreshKey] = useState(0);
  // Runtime capability flags (e.g. whether Playwright is available on this
  // deployment). Fetched once on mount; drives whether Auto-submit buttons
  // are enabled.
  const [playwrightAvailable, setPlaywrightAvailable] = useState(true);

  useEffect(() => {
    fetch("/api/runtime-capabilities")
      .then((r) => r.json())
      .then((caps) => setPlaywrightAvailable(!!caps.playwrightAvailable))
      .catch(() => {
        /* leave default; failure just means button stays enabled */
      });
  }, []);

  const load = useCallback(async () => {
    const res = await fetch(`/api/leases/${id}`);
    if (!res.ok) {
      setError("Lease not found.");
      setLoading(false);
      return;
    }
    setBundle(await res.json());
    setLoading(false);
  }, [id]);

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await fetch(`/api/leases/${id}`);
      if (!active) return;
      if (!res.ok) {
        setError("Lease not found.");
        setLoading(false);
        return;
      }
      setBundle(await res.json());
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [id]);

  async function updateTransfer(
    utility: UtilityType,
    patch: Record<string, unknown>
  ) {
    const res = await fetch(`/api/leases/${id}/transfers/${utility}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) load();
  }

  if (loading) return <div className="text-sm text-gray-400">Loading…</div>;
  if (error || !bundle)
    return <div className="text-sm text-red-500">{error ?? "Not found"}</div>;

  const primaryTenant =
    bundle.tenants.find((t) => t.isPrimary)?.tenant ??
    bundle.tenants[0]?.tenant;

  const utilitiesMissing = !bundle.utilities;

  // Count progress for summary strip
  const total = bundle.transfers.length;
  const done = bundle.transfers.filter((t) => t.status === "confirmed").length;
  const started = bundle.transfers.filter(
    (t) => t.status !== "pending"
  ).length;

  return (
    <div className="max-w-5xl">
      <div className="flex items-center gap-2 text-[12px] text-gray-400 mb-2">
        <Link
          href="/dashboard/leases"
          className="hover:text-gray-900 transition"
        >
          ← All leases
        </Link>
      </div>

      <div className="flex items-start justify-between mb-6">
        <div>
          <h1
            className="text-xl font-bold text-gray-900"
            style={{ letterSpacing: "-0.02em" }}
          >
            Utility transfer hub
          </h1>
          <p className="text-[13px] text-gray-500 mt-1">
            {bundle.listing.title} — {bundle.listing.address}
          </p>
        </div>
        <div className="text-right text-[12px] text-gray-500">
          <div>
            Start:{" "}
            <span className="font-semibold text-gray-900">
              {bundle.lease.startDate}
            </span>
          </div>
          {bundle.lease.endDate && <div>End: {bundle.lease.endDate}</div>}
          <div>
            Rent:{" "}
            <span className="font-semibold text-gray-900">
              {bundle.lease.monthlyRent
                ? `₪${bundle.lease.monthlyRent.toLocaleString()}`
                : "—"}
            </span>
          </div>
        </div>
      </div>

      {/* Progress strip */}
      <div className="rounded-2xl border border-gray-100 bg-white p-5 mb-6">
        <div className="flex items-center gap-4 mb-4 flex-wrap">
          <div>
            <div className="text-[13px] font-bold text-gray-900">
              {done} of {total} confirmed
            </div>
            <div className="text-[12px] text-gray-400">
              {started - done} in progress • {total - started} not started
            </div>
          </div>
        </div>
        <div className="h-2 rounded-full bg-gray-100 overflow-hidden mb-5">
          <div
            className="h-full bg-emerald-500 transition-all"
            style={{ width: `${(done / total) * 100}%` }}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* Incoming tenant link row */}
          <div className="rounded-xl border border-gray-100 bg-gray-50/60 p-3">
            <div className="flex items-center justify-between mb-2">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">
                  Incoming tenant
                </div>
                <div className="text-[13px] font-semibold text-gray-900">
                  {primaryTenant?.fullName ?? "—"}
                </div>
              </div>
              <AllSignedBadge
                signed={bundle.transfers.every((t) => t.tenantSignedAt)}
              />
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <CopyLinkButton
                url={portalUrl(bundle.lease.tenantAccessToken, "rent")}
                label="Copy link"
              />
              {primaryTenant?.phone && (
                <WhatsAppButton
                  phone={primaryTenant.phone}
                  name={primaryTenant.fullName}
                  message={composeTenantMessage(bundle)}
                  label="WhatsApp"
                />
              )}
            </div>
          </div>

          {/* Outgoing landlord link row */}
          <div className="rounded-xl border border-gray-100 bg-gray-50/60 p-3">
            <div className="flex items-center justify-between mb-2">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">
                  Outgoing landlord
                </div>
                <div className="text-[13px] font-semibold text-gray-900">
                  {bundle.utilities?.currentPayerName ?? "Not yet filled in"}
                </div>
              </div>
              <AllSignedBadge
                signed={bundle.transfers.every((t) => t.landlordSignedAt)}
              />
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <CopyLinkButton
                url={portalUrl(bundle.lease.landlordAccessToken, "handover")}
                label="Copy link"
              />
              {bundle.utilities?.currentPayerPhone && (
                <WhatsAppButton
                  phone={bundle.utilities.currentPayerPhone}
                  name={bundle.utilities.currentPayerName}
                  message={composeLandlordMessage(bundle)}
                  label="WhatsApp"
                />
              )}
            </div>
          </div>
        </div>
      </div>

      <LeaseAgreementCard leaseId={id} />

      {utilitiesMissing && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 mb-6 flex items-start justify-between gap-4">
          <div>
            <div className="text-[13px] font-bold text-amber-900">
              No utility info on this listing yet
            </div>
            <div className="text-[12px] text-amber-800 mt-0.5">
              Add meter and account numbers so generated forms carry the real
              data — otherwise the tenant will have to fill them in by hand.
            </div>
          </div>
          <Link
            href={`/dashboard/listings/${bundle.listing.id}/utilities`}
            className="shrink-0 bg-amber-900 text-white px-4 py-2 rounded-xl text-[12px] font-semibold hover:bg-amber-800 transition"
          >
            Add utility info
          </Link>
        </div>
      )}

      {/* Tenant strip */}
      <div className="rounded-2xl border border-gray-100 bg-white p-5 mb-6">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-400 mb-3">
          Tenants
        </div>
        <div className="flex flex-wrap gap-3">
          {bundle.tenants.map(({ tenant, isPrimary }) => (
            <div
              key={tenant.id}
              className="flex items-center gap-3 rounded-xl bg-gray-50 px-3 py-2"
            >
              <div className="w-8 h-8 rounded-lg bg-white flex items-center justify-center text-[11px] font-bold text-gray-500 uppercase">
                {tenant.fullName.charAt(0)}
              </div>
              <div>
                <div className="text-[13px] font-semibold text-gray-900">
                  {tenant.fullName}
                  {isPrimary && (
                    <span className="ml-2 text-[10px] font-semibold text-indigo-600 uppercase">
                      Primary
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-gray-400">
                  {[tenant.idNumber, tenant.phone].filter(Boolean).join(" • ") ||
                    "—"}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Utility cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        {UTILITIES.map((utility) => {
          const transfer = bundle.transfers.find((t) => t.utility === utility);
          if (!transfer) return null;
          return (
            <UtilityCard
              key={utility}
              utility={utility}
              transfer={transfer}
              leaseId={id}
              utilitiesMissing={utilitiesMissing}
              playwrightAvailable={playwrightAvailable}
              onPatch={(patch) => updateTransfer(utility, patch)}
              onSendPacket={() => {
                setSendModalPrefillEmail(null);
                setSendModalUtility(utility);
              }}
              onAutoSubmitted={() => {
                // Refresh the bundle (status flipped to submitted) + the
                // dispatch history strip (new row).
                load();
                setDispatchRefreshKey((n) => n + 1);
              }}
              dispatchRefreshKey={dispatchRefreshKey}
              onRetryDispatch={(toEmail) => {
                setSendModalPrefillEmail(toEmail);
                setSendModalUtility(utility);
              }}
            />
          );
        })}
      </div>

      {/* Shared 3-party thread */}
      <LeaseThread
        apiBase={`/api/leases/${id}/messages`}
        viewerRole="agent"
      />

      {sendModalUtility && (
        <SendPacketModal
          leaseId={id}
          utility={sendModalUtility}
          ctx={{
            listingAddress: bundle.listing.address,
            startDate: bundle.lease.startDate,
            agentName: bundle.agent.name,
            agentEmail: bundle.agent.email,
            agentPhone: bundle.agent.phone,
            primaryTenantName: primaryTenant?.fullName ?? null,
            primaryTenantEmail: primaryTenant?.email ?? null,
            landlordName: bundle.utilities?.currentPayerName ?? null,
            landlordEmail: bundle.utilities?.currentPayerEmail ?? null,
          }}
          prefillEmail={sendModalPrefillEmail}
          onClose={() => {
            setSendModalUtility(null);
            setSendModalPrefillEmail(null);
          }}
          onDispatched={() => {
            // Refresh the lease bundle so the card reflects status=submitted.
            load();
            setDispatchRefreshKey((n) => n + 1);
          }}
        />
      )}
    </div>
  );
}

function UtilityCard({
  utility,
  transfer,
  leaseId,
  utilitiesMissing,
  playwrightAvailable,
  onPatch,
  onSendPacket,
  onAutoSubmitted,
  dispatchRefreshKey,
  onRetryDispatch,
}: {
  utility: UtilityType;
  transfer: LeaseBundle["transfers"][number];
  leaseId: string;
  utilitiesMissing: boolean;
  playwrightAvailable: boolean;
  onPatch: (patch: Record<string, unknown>) => void;
  onSendPacket: () => void;
  onAutoSubmitted: () => void;
  dispatchRefreshKey: number;
  onRetryDispatch: (toEmail: string) => void;
}) {
  const [autoSubmitting, setAutoSubmitting] = useState(false);
  const [autoSubmitError, setAutoSubmitError] = useState<string | null>(null);
  // Portal drivers need Playwright on the runtime. Gas is email-only, so it
  // stays enabled everywhere. Everything else gates on the capability flag.
  const baseReady = AUTO_SUBMIT_READY[utility];
  const needsBrowser = utility !== "gas";
  const driverReady = {
    ok: baseReady.ok && (!needsBrowser || playwrightAvailable),
    label:
      baseReady.ok && needsBrowser && !playwrightAvailable
        ? `${baseReady.label} (needs self-hosted worker)`
        : baseReady.label,
  };

  async function runAutoSubmit() {
    if (!confirm(
      `Auto-submit the ${utility} transfer via ${driverReady.label}?\n\nThis will file the transfer directly with the provider. The process can take up to a minute.`
    )) {
      return;
    }
    setAutoSubmitting(true);
    setAutoSubmitError(null);
    try {
      const res = await fetch(
        `/api/leases/${leaseId}/transfers/${utility}/autosubmit`,
        { method: "POST" }
      );
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setAutoSubmitError(data.error ?? `Auto-submit failed`);
      } else {
        onAutoSubmitted();
      }
    } catch (err) {
      setAutoSubmitError(
        err instanceof Error ? err.message : "Auto-submit network error"
      );
    }
    setAutoSubmitting(false);
  }
  const meta = UTILITY_META[utility];
  const status = STATUS_STYLES[transfer.status];
  const [meterReading, setMeterReading] = useState(
    transfer.handoverMeterReading ?? ""
  );
  const [notes, setNotes] = useState(transfer.notes ?? "");

  return (
    <div
      className={`rounded-2xl border border-gray-100 bg-gradient-to-br ${meta.accent} p-5`}
    >
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center text-gray-700">
            {meta.icon}
          </div>
          <div>
            <div className="text-[13px] font-bold text-gray-900">
              {meta.en}
            </div>
            <div className="text-[11px] text-gray-500">{meta.he}</div>
          </div>
        </div>
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold ${status.cls}`}
        >
          {status.label}
        </span>
      </div>

      <div className="space-y-2 mb-4">
        <label className="block text-[11px] font-semibold text-gray-600">
          Meter reading at handover
        </label>
        <input
          type="text"
          value={meterReading}
          onChange={(e) => setMeterReading(e.target.value)}
          onBlur={() =>
            meterReading !== (transfer.handoverMeterReading ?? "") &&
            onPatch({ handoverMeterReading: meterReading || null })
          }
          placeholder={utility === "arnona" ? "—" : "e.g. 048321"}
          disabled={utility === "arnona"}
          className="w-full px-3 py-2 rounded-xl border border-white bg-white/70 text-[13px] focus:border-gray-900 focus:outline-none disabled:opacity-40"
        />
      </div>

      <div className="flex items-center gap-2 mb-3 flex-wrap">
        {driverReady.ok ? (
          <button
            type="button"
            onClick={runAutoSubmit}
            disabled={autoSubmitting}
            className="inline-flex items-center gap-1.5 bg-indigo-600 text-white px-3 py-2 rounded-xl text-[12px] font-semibold hover:bg-indigo-500 transition disabled:opacity-50"
            title={`Auto-submit via ${driverReady.label}`}
          >
            <svg
              className="w-3.5 h-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M13 10V3L4 14h7v7l9-11h-7z"
              />
            </svg>
            {autoSubmitting ? "Submitting…" : "Auto-submit"}
          </button>
        ) : (
          <button
            type="button"
            disabled
            className="inline-flex items-center gap-1.5 bg-white/70 text-gray-400 px-3 py-2 rounded-xl text-[12px] font-semibold border border-white cursor-not-allowed"
            title={driverReady.label}
          >
            <svg
              className="w-3.5 h-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M13 10V3L4 14h7v7l9-11h-7z"
              />
            </svg>
            Auto-submit
          </button>
        )}
        <button
          type="button"
          onClick={onSendPacket}
          className="inline-flex items-center gap-1.5 bg-gray-900 text-white px-3 py-2 rounded-xl text-[12px] font-semibold hover:bg-gray-800 transition"
        >
          <svg
            className="w-3.5 h-3.5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
            />
          </svg>
          Send packet
        </button>
        <a
          href={`/api/leases/${leaseId}/transfers/${utility}/packet`}
          className="inline-flex items-center gap-1.5 border border-white bg-white/70 text-gray-700 px-3 py-2 rounded-xl text-[12px] font-semibold hover:bg-white transition"
          title="Download the ZIP packet without sending"
        >
          ZIP
        </a>
        <a
          href={`/api/leases/${leaseId}/transfers/${utility}/pdf`}
          target="_blank"
          rel="noopener"
          className="inline-flex items-center gap-1.5 border border-white bg-white/70 text-gray-700 px-3 py-2 rounded-xl text-[12px] font-semibold hover:bg-white transition"
        >
          PDF
        </a>
        <select
          value={transfer.status}
          onChange={(e) =>
            onPatch({ status: e.target.value as TransferStatus })
          }
          className="px-3 py-2 rounded-xl border border-white bg-white/70 text-[12px] font-semibold focus:border-gray-900 focus:outline-none"
        >
          <option value="pending">Pending</option>
          <option value="form_generated">Form ready</option>
          <option value="submitted">Submitted</option>
          <option value="confirmed">Confirmed</option>
          <option value="failed">Failed</option>
        </select>
      </div>

      <textarea
        rows={2}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        onBlur={() =>
          notes !== (transfer.notes ?? "") &&
          onPatch({ notes: notes || null })
        }
        placeholder="Notes (optional)"
        className="w-full px-3 py-2 rounded-xl border border-white bg-white/70 text-[12px] focus:border-gray-900 focus:outline-none"
      />

      {autoSubmitError && (
        <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-700">
          <span className="font-semibold">Auto-submit failed:</span>{" "}
          {autoSubmitError}
        </div>
      )}

      {utilitiesMissing && (
        <div className="mt-3 text-[11px] text-amber-700">
          ⚠ Listing has no {meta.en.toLowerCase()} info — PDF will be blank for
          the account/meter fields.
        </div>
      )}

      <DispatchHistory
        leaseId={leaseId}
        utility={utility}
        refreshKey={dispatchRefreshKey}
        onRetry={onRetryDispatch}
      />

      <div className="mt-3 flex items-center gap-2 flex-wrap">
        <SignedPill
          label="Tenant"
          signedAt={transfer.tenantSignedAt}
        />
        <SignedPill
          label="Landlord"
          signedAt={transfer.landlordSignedAt}
        />
      </div>
      {!transfer.tenantSignedAt &&
        !transfer.landlordSignedAt &&
        transfer.pdfGeneratedAt && (
          <div className="mt-2 text-[11px] text-gray-400">
            Last PDF generated{" "}
            {new Date(transfer.pdfGeneratedAt).toLocaleString()}
          </div>
        )}
    </div>
  );
}

function SignedPill({
  label,
  signedAt,
}: {
  label: string;
  signedAt: string | null;
}) {
  if (signedAt) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
        ✓ {label} signed {new Date(signedAt).toLocaleDateString()}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-white/70 text-gray-400 text-[11px] font-semibold">
      {label}: awaiting
    </span>
  );
}

function CopyLinkButton({ url, label }: { url: string; label: string }) {
  const [copied, setCopied] = useState(false);
  async function doCopy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt("Copy this link:", url);
    }
  }
  return (
    <button
      type="button"
      onClick={doCopy}
      className="inline-flex items-center gap-1.5 border border-gray-200 bg-white text-gray-700 px-3 py-1.5 rounded-xl text-[12px] font-semibold hover:bg-gray-50 transition"
    >
      <svg
        className="w-3.5 h-3.5"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={2}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
        />
      </svg>
      {copied ? "Copied!" : label}
    </button>
  );
}

function AllSignedBadge({ signed }: { signed: boolean }) {
  return signed ? (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
      ✓ Signed
    </span>
  ) : (
    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-gray-100 text-gray-500 text-[11px] font-semibold">
      Awaiting
    </span>
  );
}

/** Generic WhatsApp launcher — opens wa.me with a pre-composed message. */
function WhatsAppButton({
  phone,
  message,
  label,
}: {
  phone: string;
  name?: string | null;
  message: string;
  label: string;
}) {
  const digits = phone.replace(/\D+/g, "");
  const intl = digits.startsWith("0")
    ? "972" + digits.slice(1)
    : digits.startsWith("972")
      ? digits
      : digits;
  const href = `https://wa.me/${intl}?text=${encodeURIComponent(message)}`;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      className="inline-flex items-center gap-1.5 bg-emerald-600 text-white px-3 py-1.5 rounded-xl text-[12px] font-semibold hover:bg-emerald-500 transition"
    >
      <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
      </svg>
      {label}
    </a>
  );
}

/** Build an absolute URL for a portal token, with SSR safety. */
function portalUrl(token: string, path: "rent" | "handover") {
  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://telavio.app";
  return `${origin}/${path}/${token}`;
}

function composeTenantMessage(bundle: LeaseBundle): string {
  const name =
    bundle.tenants.find((t) => t.isPrimary)?.tenant.fullName ??
    bundle.tenants[0]?.tenant.fullName ??
    "";
  return [
    `שלום ${name.split(" ")[0]},`,
    `העברת חשבונות החשמל, המים, הגז והארנונה בדירה ב-${bundle.listing.address} החל מ-${bundle.lease.startDate}.`,
    "",
    `לחתימה אחת על כל ארבעת הטפסים:`,
    portalUrl(bundle.lease.tenantAccessToken, "rent"),
    "",
    "בכל שאלה — אני כאן.",
  ].join("\n");
}

function composeLandlordMessage(bundle: LeaseBundle): string {
  const landlordName = bundle.utilities?.currentPayerName ?? "";
  const tenantName =
    bundle.tenants.find((t) => t.isPrimary)?.tenant.fullName ??
    bundle.tenants[0]?.tenant.fullName ??
    "";
  return [
    landlordName ? `שלום ${landlordName.split(" ")[0]},` : "שלום,",
    `לצורך העברת חשבונות הדירה ב-${bundle.listing.address} על שמו של הדייר החדש (${tenantName}) החל מ-${bundle.lease.startDate},`,
    `נדרשת חתימתך כבעל החשבון היוצא על ארבעת הטפסים (חשמל, מים, גז, ארנונה).`,
    "",
    "חתימה אחת מספיקה לכולם:",
    portalUrl(bundle.lease.landlordAccessToken, "handover"),
    "",
    "תודה!",
  ].join("\n");
}
