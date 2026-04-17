"use client";

/**
 * "Send packet" modal for a single utility on a lease.
 *
 * Agent picks a recipient (provider / tenant / landlord / self / custom),
 * reviews a pre-composed subject + body, and fires. The server re-attaches
 * the packet files (agent can't forget them). Status updates flow through
 * the `onDispatched` callback so the parent card can refresh.
 */

import { useEffect, useMemo, useState } from "react";
import { PROVIDER_EMAIL_TARGETS } from "@/lib/provider-directory";
import type { UtilityType } from "@/lib/leases";

interface LeaseCtx {
  listingAddress: string;
  startDate: string;
  agentName: string;
  agentEmail?: string | null;
  agentPhone?: string | null;
  primaryTenantName?: string | null;
  primaryTenantEmail?: string | null;
  landlordName?: string | null;
  landlordEmail?: string | null;
}

interface RecipientOption {
  id: string;
  label: string;
  email: string | null;
  note?: string;
  warning?: string;
  portalUrl?: string;
}

const UTILITY_HE: Record<UtilityType, string> = {
  electricity: "חשמל",
  water: "מים",
  gas: "גז",
  arnona: "ארנונה",
};

const UTILITY_EN: Record<UtilityType, string> = {
  electricity: "Electricity",
  water: "Water",
  gas: "Gas",
  arnona: "Arnona",
};

export default function SendPacketModal({
  leaseId,
  utility,
  ctx,
  prefillEmail,
  onClose,
  onDispatched,
}: {
  leaseId: string;
  utility: UtilityType;
  ctx: LeaseCtx;
  /** If set, pre-selects the recipient matching this email (or "custom" with
   *  the email filled in). Used by the dispatch-history retry flow. */
  prefillEmail?: string | null;
  onClose: () => void;
  onDispatched: () => void;
}) {
  const recipientOptions = useMemo<RecipientOption[]>(() => {
    const providers: RecipientOption[] = PROVIDER_EMAIL_TARGETS[utility].map(
      (p) => ({
        id: `provider:${p.email}`,
        label: p.label,
        email: p.email,
        note: p.hebrewNote,
        warning: p.portalPreferred
          ? "This provider prefers its online portal — email is a fallback."
          : undefined,
        portalUrl: p.portalUrl,
      })
    );
    const parties: RecipientOption[] = [];
    if (ctx.primaryTenantEmail && ctx.primaryTenantName) {
      parties.push({
        id: "tenant",
        label: `Tenant — ${ctx.primaryTenantName}`,
        email: ctx.primaryTenantEmail,
      });
    }
    if (ctx.landlordEmail && ctx.landlordName) {
      parties.push({
        id: "landlord",
        label: `Landlord — ${ctx.landlordName}`,
        email: ctx.landlordEmail,
      });
    }
    if (ctx.agentEmail) {
      parties.push({
        id: "self",
        label: `Me — ${ctx.agentEmail}`,
        email: ctx.agentEmail,
      });
    }
    return [
      ...providers,
      ...parties,
      { id: "custom", label: "Custom email…", email: null },
    ];
  }, [utility, ctx]);

  // If a prefill email is supplied, try to match it to one of the canned
  // recipient options; fall back to the "custom" option with the email
  // filled in.
  const initialRecipient = (() => {
    if (!prefillEmail) return recipientOptions[0]?.id ?? "custom";
    const match = recipientOptions.find(
      (o) => o.email?.toLowerCase() === prefillEmail.toLowerCase()
    );
    return match ? match.id : "custom";
  })();
  const [recipientId, setRecipientId] = useState<string>(initialRecipient);
  const [customEmail, setCustomEmail] = useState(
    prefillEmail && initialRecipient === "custom" ? prefillEmail : ""
  );
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    toEmail: string;
    attachmentCount: number;
    attachmentTotalBytes: number;
  } | null>(null);

  const selected = recipientOptions.find((o) => o.id === recipientId) ?? null;
  const toEmail =
    selected?.id === "custom" ? customEmail.trim() : selected?.email ?? "";

  // Pre-fill subject + body whenever the recipient type changes. The agent
  // can still edit before sending.
  useEffect(() => {
    if (!selected) return;
    const utHe = UTILITY_HE[utility];
    const utEn = UTILITY_EN[utility];
    setSubject(
      `בקשת העברת חשבון ${utHe} — ${ctx.listingAddress} / ${utEn} transfer request`
    );
    const startingWith = selected.id.startsWith("provider:")
      ? `שלום,

מצורפת בקשה להעברת חשבון ה${utHe} בנכס שכתובתו ${ctx.listingAddress} על שם הדייר החדש, תחילה מתאריך ${ctx.startDate}.

המסמכים המצורפים:
• מכתב הרשאה חתום על ידי בעל החשבון היוצא והדייר הנכנס
${ctx.agentName ? `• הסכם השכירות החתום\n• תמונות מונה / ת.ז. במידת הצורך` : ""}

נודה לאישור ההעברה והודעה על השלמתה.

תודה,
${ctx.agentName}${ctx.agentPhone ? ` — ${ctx.agentPhone}` : ""}`
      : selected.id === "tenant"
        ? `Hi ${ctx.primaryTenantName?.split(" ")[0] ?? ""},

Attached is the complete submission packet for transferring the ${utEn.toLowerCase()} account at ${ctx.listingAddress} into your name, effective ${ctx.startDate}.

You can either forward the authorization letter to the provider yourself, or keep it for your records — I'm handling the submission.

${ctx.agentName}`
        : selected.id === "landlord"
          ? `Hi ${ctx.landlordName?.split(" ")[0] ?? ""},

For your records — attached is the signed packet transferring the ${utEn.toLowerCase()} account at ${ctx.listingAddress} out of your name, effective ${ctx.startDate}.

${ctx.agentName}`
          : `Submission packet for ${utEn} transfer at ${ctx.listingAddress}, starting ${ctx.startDate}.

Attached:
- Signed authorization letter
- Signed lease agreement (if uploaded)
- Any photos attached to the lease thread

${ctx.agentName}${ctx.agentPhone ? ` • ${ctx.agentPhone}` : ""}`;
    setBody(startingWith);
  }, [recipientId, selected, utility, ctx]);

  async function doSend() {
    setError(null);
    setResult(null);
    if (!toEmail || !/^\S+@\S+\.\S+$/.test(toEmail)) {
      setError("Enter a valid recipient email.");
      return;
    }
    setSending(true);
    const res = await fetch(
      `/api/leases/${leaseId}/transfers/${utility}/dispatch`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toEmail, subject, body }),
      }
    );
    const data = await res.json().catch(() => ({}));
    setSending(false);
    if (!res.ok || !data.ok) {
      setError(data.error ?? "Send failed");
      return;
    }
    setResult({
      toEmail,
      attachmentCount: data.attachmentCount,
      attachmentTotalBytes: data.attachmentTotalBytes,
    });
    onDispatched();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 md:p-10 bg-black/30 backdrop-blur-sm">
      <div className="relative w-full max-w-xl bg-white rounded-3xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">
              Send packet
            </div>
            <div className="text-[15px] font-bold text-gray-900">
              {UTILITY_EN[utility]}
              <span className="text-gray-400 ml-2 font-medium">
                · {ctx.listingAddress}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-900 text-lg w-8 h-8 rounded-full hover:bg-gray-100 transition"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {result ? (
          <div className="p-6 text-center">
            <div className="text-3xl mb-2">✅</div>
            <div className="text-[14px] font-bold text-gray-900 mb-1">
              Packet sent
            </div>
            <p className="text-[12px] text-gray-500 mb-4">
              Sent to <span className="font-semibold">{result.toEmail}</span>{" "}
              with {result.attachmentCount} attachment
              {result.attachmentCount === 1 ? "" : "s"} (
              {formatBytes(result.attachmentTotalBytes)}). Utility status
              updated to <span className="font-semibold">Submitted</span>.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="bg-gray-900 text-white px-5 py-2 rounded-xl text-[13px] font-semibold hover:bg-gray-800 transition"
            >
              Done
            </button>
          </div>
        ) : (
          <div className="p-5 space-y-4">
            {/* Recipient picker */}
            <div>
              <label className="block text-[12px] font-semibold text-gray-700 mb-1.5">
                To
              </label>
              <select
                value={recipientId}
                onChange={(e) => setRecipientId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-[13px] focus:border-gray-900 focus:outline-none"
              >
                {recipientOptions.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                    {o.email ? ` <${o.email}>` : ""}
                  </option>
                ))}
              </select>
              {selected?.id === "custom" && (
                <input
                  type="email"
                  value={customEmail}
                  onChange={(e) => setCustomEmail(e.target.value)}
                  placeholder="recipient@example.com"
                  className="mt-2 w-full px-3 py-2 rounded-xl border border-gray-200 text-[13px] focus:border-gray-900 focus:outline-none"
                />
              )}
              {selected?.note && (
                <p className="mt-2 text-[11px] text-gray-500">
                  {selected.note}
                </p>
              )}
              {selected?.warning && (
                <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
                  ⚠ {selected.warning}
                  {selected.portalUrl && (
                    <>
                      {" "}
                      <a
                        href={selected.portalUrl}
                        target="_blank"
                        rel="noopener"
                        className="font-semibold underline hover:no-underline"
                      >
                        Open portal →
                      </a>
                    </>
                  )}
                </div>
              )}
              {utility === "arnona" &&
                PROVIDER_EMAIL_TARGETS.arnona.length === 0 && (
                  <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
                    ⚠ Arnona transfers are portal-only in every Israeli
                    municipality. Use this flow to email the packet to
                    yourself / the tenant, then upload at the municipal
                    portal.
                  </div>
                )}
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-gray-700 mb-1.5">
                Subject
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-[13px] focus:border-gray-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-gray-700 mb-1.5">
                Message
              </label>
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={10}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-[13px] font-mono focus:border-gray-900 focus:outline-none"
              />
            </div>

            <div className="rounded-xl bg-gray-50 border border-gray-100 px-3 py-2 text-[11px] text-gray-500">
              <span className="font-semibold text-gray-700">Attachments:</span>{" "}
              signed authorization letter, lease agreement (if uploaded), and
              every photo/PDF in the lease thread — added automatically by the
              server.
            </div>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700">
                {error}
              </div>
            )}

            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={sending}
                className="text-[13px] font-medium text-gray-400 hover:text-gray-900 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={doSend}
                disabled={sending || !toEmail}
                className="bg-gray-900 text-white px-5 py-2 rounded-xl text-[13px] font-semibold hover:bg-gray-800 transition disabled:opacity-50"
              >
                {sending ? "Sending…" : "Send packet"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
