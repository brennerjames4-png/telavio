"use client";

/**
 * Upload / view / replace / remove the lease agreement PDF for a lease.
 *
 * Rendered on the agent transfer hub. The same document is consumed by
 * Tel Aviv arnona + Mei Avivim submissions, so we want it in the agent's
 * face as soon as they open a new lease.
 */

import { useEffect, useRef, useState } from "react";

interface AgreementInfo {
  url: string;
  name: string | null;
  mime: string | null;
  size: number | null;
  uploadedAt: string | null;
}

const ACCEPT = "application/pdf,image/jpeg,image/png,image/heic,image/heif";
const MAX_BYTES = 20 * 1024 * 1024;

export default function LeaseAgreementCard({ leaseId }: { leaseId: string }) {
  const [agreement, setAgreement] = useState<AgreementInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await fetch(`/api/leases/${leaseId}/agreement`);
      if (!active) return;
      if (res.ok) {
        const data = await res.json();
        setAgreement(data.agreement);
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [leaseId]);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setError(null);
    if (f.size > MAX_BYTES) {
      setError("File is too large (20 MB max).");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    setUploading(true);
    const form = new FormData();
    form.set("file", f);
    const res = await fetch(`/api/leases/${leaseId}/agreement`, {
      method: "POST",
      body: form,
    });
    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (res.ok) {
      const data = await res.json();
      setAgreement(data.agreement);
    } else {
      const err = await res.json().catch(() => ({}));
      setError(err.error ?? "Upload failed");
    }
  }

  async function handleDelete() {
    if (!confirm("Remove the lease agreement from this lease?")) return;
    const res = await fetch(`/api/leases/${leaseId}/agreement`, {
      method: "DELETE",
    });
    if (res.ok) setAgreement(null);
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-gray-100 bg-white p-5 mb-6">
        <div className="text-[12px] text-gray-400">Loading…</div>
      </div>
    );
  }

  if (!agreement) {
    return (
      <div className="rounded-2xl border border-dashed border-indigo-200 bg-indigo-50/40 p-5 mb-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-lg">📄</span>
              <div className="text-[13px] font-bold text-gray-900">
                Lease agreement
              </div>
              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-red-50 text-red-600 text-[10px] font-bold uppercase tracking-wide">
                Required
              </span>
            </div>
            <p className="text-[12px] text-gray-600 leading-relaxed">
              Tel Aviv arnona and Mei Avivim require the signed lease agreement
              on every transfer submission. Upload once here — it&apos;s reused
              across all four utilities.
            </p>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPT}
            onChange={handleFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="shrink-0 bg-indigo-600 text-white px-4 py-2 rounded-xl text-[12px] font-semibold hover:bg-indigo-500 transition disabled:opacity-50"
          >
            {uploading ? "Uploading…" : "Upload lease PDF"}
          </button>
        </div>
        {error && (
          <div className="mt-3 px-3 py-2 rounded-xl bg-red-50 text-red-700 text-[12px]">
            {error}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-5 mb-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-lg">📄</span>
            <div className="text-[13px] font-bold text-gray-900">
              Lease agreement
            </div>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[10px] font-bold uppercase tracking-wide">
              ✓ On file
            </span>
          </div>
          <div className="text-[12px] text-gray-500 truncate">
            {agreement.name ?? "lease.pdf"}
            {agreement.size && (
              <span className="text-gray-400 ml-2">
                {formatSize(agreement.size)}
              </span>
            )}
            {agreement.uploadedAt && (
              <span className="text-gray-400 ml-2">
                • uploaded {new Date(agreement.uploadedAt).toLocaleDateString()}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <a
            href={agreement.url}
            target="_blank"
            rel="noopener"
            className="inline-flex items-center gap-1.5 border border-gray-200 bg-white text-gray-700 px-3 py-1.5 rounded-xl text-[12px] font-semibold hover:bg-gray-50 transition"
          >
            View
          </a>
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPT}
            onChange={handleFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="inline-flex items-center gap-1.5 border border-gray-200 bg-white text-gray-700 px-3 py-1.5 rounded-xl text-[12px] font-semibold hover:bg-gray-50 transition disabled:opacity-50"
          >
            {uploading ? "…" : "Replace"}
          </button>
          <button
            type="button"
            onClick={handleDelete}
            className="inline-flex items-center gap-1.5 border border-red-100 bg-white text-red-500 px-3 py-1.5 rounded-xl text-[12px] font-semibold hover:bg-red-50 transition"
          >
            Remove
          </button>
        </div>
      </div>
      {error && (
        <div className="mt-3 px-3 py-2 rounded-xl bg-red-50 text-red-700 text-[12px]">
          {error}
        </div>
      )}
    </div>
  );
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
