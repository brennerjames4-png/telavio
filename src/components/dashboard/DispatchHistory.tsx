"use client";

/**
 * Compact audit-log strip for a single utility on a lease.
 *
 * Shows the most recent dispatch inline ("Sent to moked@mei-avivim.co.il ·
 * 2h ago") with a small chevron to expand the full list. Each row shows
 * recipient, delivery status (from the Resend webhook, once that's firing),
 * and a retry button that re-opens the Send Packet modal pre-filled with
 * the same recipient so the agent can resend without retyping anything.
 */

import { useCallback, useEffect, useState } from "react";
import type { UtilityType } from "@/lib/leases";

type Status = "sent" | "failed" | "delivered" | "bounced" | "complained";

interface DispatchRow {
  id: string;
  toEmail: string;
  subject: string;
  status: Status;
  errorMessage: string | null;
  attachmentCount: number;
  attachmentTotalBytes: number;
  sentAt: string;
}

const STATUS_META: Record<
  Status,
  { label: string; cls: string }
> = {
  sent: { label: "Sent", cls: "bg-sky-50 text-sky-700" },
  failed: { label: "Failed", cls: "bg-red-50 text-red-700" },
  delivered: { label: "Delivered", cls: "bg-emerald-50 text-emerald-700" },
  bounced: { label: "Bounced", cls: "bg-red-50 text-red-700" },
  complained: { label: "Complained", cls: "bg-amber-50 text-amber-700" },
};

export default function DispatchHistory({
  leaseId,
  utility,
  refreshKey,
  onRetry,
}: {
  leaseId: string;
  utility: UtilityType;
  /** Bumped by the parent after a successful send to force a re-fetch. */
  refreshKey: number;
  /** Open the Send Packet modal pre-filled for this recipient. */
  onRetry: (toEmail: string) => void;
}) {
  const [rows, setRows] = useState<DispatchRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(
      `/api/leases/${leaseId}/transfers/${utility}/dispatch`
    );
    if (res.ok) {
      const data = (await res.json()) as DispatchRow[];
      // Server returns ascending; we want most-recent first.
      setRows([...data].reverse());
    }
    setLoading(false);
  }, [leaseId, utility]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  if (loading) {
    return null; // keep the card tight while we check
  }
  if (rows.length === 0) {
    return null;
  }

  const latest = rows[0];
  const latestMeta = STATUS_META[latest.status];

  return (
    <div className="mt-3 rounded-xl bg-white/70 border border-white">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center gap-2 px-3 py-2 text-left"
      >
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide ${latestMeta.cls}`}
        >
          {latestMeta.label}
        </span>
        <div className="flex-1 min-w-0 text-[12px] truncate">
          <span className="text-gray-700 font-medium">{latest.toEmail}</span>
          <span className="text-gray-400"> · {relative(latest.sentAt)}</span>
          {rows.length > 1 && (
            <span className="text-gray-400 ml-1">· +{rows.length - 1} more</span>
          )}
        </div>
        <svg
          className={`w-3.5 h-3.5 text-gray-400 transition-transform ${
            expanded ? "rotate-180" : ""
          }`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M19 9l-7 7-7-7"
          />
        </svg>
      </button>

      {expanded && (
        <div className="border-t border-gray-100 px-3 py-2 space-y-2">
          {rows.map((row) => {
            const meta = STATUS_META[row.status];
            return (
              <div
                key={row.id}
                className="flex items-start justify-between gap-2 text-[12px]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center px-1.5 py-0 rounded-md text-[10px] font-bold uppercase tracking-wide ${meta.cls}`}
                    >
                      {meta.label}
                    </span>
                    <span className="font-medium text-gray-700 truncate">
                      {row.toEmail}
                    </span>
                  </div>
                  <div className="text-gray-400 text-[11px] truncate">
                    {new Date(row.sentAt).toLocaleString()} ·{" "}
                    {row.attachmentCount} file
                    {row.attachmentCount === 1 ? "" : "s"} ·{" "}
                    {formatBytes(row.attachmentTotalBytes)}
                  </div>
                  {row.errorMessage && (
                    <div className="mt-0.5 text-red-600 text-[11px]">
                      {row.errorMessage}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onRetry(row.toEmail)}
                  className="shrink-0 text-[11px] font-semibold text-indigo-600 hover:text-indigo-500 transition"
                >
                  Resend →
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function relative(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const s = Math.floor(ms / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(iso).toLocaleDateString();
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
