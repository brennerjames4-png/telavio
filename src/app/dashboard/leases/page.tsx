"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface LeaseRow {
  id: string;
  listingId: string;
  status: "draft" | "active" | "ended" | "cancelled";
  startDate: string;
  endDate: string | null;
  monthlyRent: number | null;
  createdAt: string;
  listingTitle: string;
  listingAddress: string;
  unreadCount: number;
}

const STATUS_STYLES: Record<LeaseRow["status"], string> = {
  draft: "bg-gray-100 text-gray-600",
  active: "bg-emerald-50 text-emerald-600",
  ended: "bg-gray-100 text-gray-400",
  cancelled: "bg-red-50 text-red-500",
};

export default function LeasesPage() {
  const [leases, setLeases] = useState<LeaseRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/leases")
      .then((r) => r.json())
      .then((rows) => {
        setLeases(rows);
        setLoading(false);
      });
  }, []);

  return (
    <div className="max-w-5xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1
            className="text-xl font-bold text-gray-900"
            style={{ letterSpacing: "-0.02em" }}
          >
            Leases
          </h1>
          <p className="text-[13px] text-gray-500 mt-1">
            Active rentals and their utility-transfer status.
          </p>
        </div>
        <Link
          href="/dashboard/leases/new"
          className="inline-flex items-center gap-1.5 bg-gray-900 text-white px-4 py-2 rounded-xl text-[13px] font-semibold hover:bg-gray-800 transition"
        >
          <svg
            className="w-3.5 h-3.5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2.5}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 4v16m8-8H4"
            />
          </svg>
          New lease
        </Link>
      </div>

      {loading ? (
        <div className="text-sm text-gray-400">Loading…</div>
      ) : leases.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-200 p-10 text-center">
          <p className="text-[14px] font-semibold text-gray-700 mb-1">
            No leases yet
          </p>
          <p className="text-[12px] text-gray-400 mb-4">
            Create a lease when a listing is rented to auto-generate
            utility-transfer forms.
          </p>
          <Link
            href="/dashboard/leases/new"
            className="inline-flex items-center text-[13px] font-semibold text-indigo-600 hover:text-indigo-500 transition"
          >
            Create your first lease →
          </Link>
        </div>
      ) : (
        <div className="rounded-2xl border border-gray-100 bg-white overflow-hidden">
          <table className="w-full text-[13px]">
            <thead className="bg-gray-50/50 border-b border-gray-100">
              <tr className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">
                <th className="text-left px-5 py-3">Listing</th>
                <th className="text-left px-5 py-3">Status</th>
                <th className="text-left px-5 py-3">Start</th>
                <th className="text-left px-5 py-3">Rent</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody>
              {leases.map((l) => (
                <tr
                  key={l.id}
                  className="border-b border-gray-50 last:border-b-0 hover:bg-gray-50/30 transition"
                >
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-2">
                      <div className="font-medium text-gray-900">
                        {l.listingTitle}
                      </div>
                      {l.unreadCount > 0 && (
                        <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1.5 rounded-full bg-indigo-600 text-white text-[10px] font-bold">
                          {l.unreadCount > 99 ? "99+" : l.unreadCount}
                        </span>
                      )}
                    </div>
                    <div className="text-[12px] text-gray-400">
                      {l.listingAddress}
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold ${STATUS_STYLES[l.status]}`}
                    >
                      {l.status}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-gray-600">{l.startDate}</td>
                  <td className="px-5 py-4 text-gray-600">
                    {l.monthlyRent
                      ? `₪${l.monthlyRent.toLocaleString()}`
                      : "—"}
                  </td>
                  <td className="px-5 py-4 text-right">
                    <Link
                      href={`/dashboard/leases/${l.id}`}
                      className="text-[12px] font-semibold text-indigo-600 hover:text-indigo-500 transition"
                    >
                      Open hub →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
