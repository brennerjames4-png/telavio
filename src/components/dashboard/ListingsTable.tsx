"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatPrice, formatRooms } from "@/lib/utils";

interface Photo {
  id: string;
  url: string;
}

interface Listing {
  id: string;
  title: string;
  address: string;
  price: number;
  type: "rent" | "sale";
  status: "active" | "rented" | "sold" | "inactive";
  rooms: string | null;
  sizeSquareMeters: number | null;
  photos: Photo[];
}

export default function ListingsTable({
  listings: initialListings,
}: {
  listings: Listing[];
}) {
  const router = useRouter();
  const [listings, setListings] = useState(initialListings);
  const [filter, setFilter] = useState<"all" | "rent" | "sale">("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [deleting, setDeleting] = useState<string | null>(null);

  const filtered = listings.filter((l) => {
    if (filter !== "all" && l.type !== filter) return false;
    if (statusFilter !== "all" && l.status !== statusFilter) return false;
    return true;
  });

  async function toggleStatus(id: string, current: string) {
    const newStatus = current === "active" ? "inactive" : "active";
    const res = await fetch(`/api/listings/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: newStatus }),
    });
    if (res.ok) {
      setListings((prev) =>
        prev.map((l) =>
          l.id === id ? { ...l, status: newStatus as Listing["status"] } : l
        )
      );
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this listing? This cannot be undone.")) return;
    setDeleting(id);
    const res = await fetch(`/api/listings/${id}`, { method: "DELETE" });
    if (res.ok) {
      setListings((prev) => prev.filter((l) => l.id !== id));
    }
    setDeleting(null);
  }

  const statusStyles: Record<string, { bg: string; text: string; dot: string }> = {
    active: { bg: "bg-emerald-50", text: "text-emerald-700", dot: "bg-emerald-500" },
    inactive: { bg: "bg-gray-50", text: "text-gray-500", dot: "bg-gray-400" },
    rented: { bg: "bg-violet-50", text: "text-violet-700", dot: "bg-violet-500" },
    sold: { bg: "bg-indigo-50", text: "text-indigo-700", dot: "bg-indigo-500" },
  };

  return (
    <div>
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <div className="inline-flex rounded-xl bg-gray-100 p-0.5">
          {(["all", "rent", "sale"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setFilter(t)}
              className={`px-4 py-1.5 text-[12px] font-semibold rounded-[10px] transition ${
                filter === t
                  ? "bg-white text-gray-900 shadow-sm"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              {t === "all" ? "All" : t === "rent" ? "Rent" : "Sale"}
            </button>
          ))}
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-1.5 text-[12px] font-medium border border-gray-200 rounded-xl bg-white text-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="rented">Rented</option>
          <option value="sold">Sold</option>
        </select>
        <span className="text-[11px] text-gray-400 font-medium ml-auto">
          {filtered.length} listing{filtered.length !== 1 ? "s" : ""}
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-2xl border border-gray-100">
          <svg className="w-10 h-10 text-gray-200 mx-auto mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
          </svg>
          <p className="text-[13px] text-gray-400 mb-3">No listings found</p>
          <Link
            href="/dashboard/listings/new"
            className="text-[13px] text-gray-900 font-semibold hover:text-indigo-600 transition"
          >
            Add your first listing &rarr;
          </Link>
        </div>
      ) : (
        <div className="grid gap-3">
          {filtered.map((listing) => {
            const accent = listing.type === "rent" ? "#10b981" : "#8b5cf6";
            const st = statusStyles[listing.status] || statusStyles.inactive;
            return (
              <div
                key={listing.id}
                className="bg-white rounded-2xl border border-gray-100 p-4 flex flex-col sm:flex-row gap-4 items-start hover:border-gray-200 transition group"
              >
                {/* Thumbnail */}
                <div className="w-full sm:w-20 h-16 bg-gray-50 rounded-xl overflow-hidden flex-shrink-0">
                  {listing.photos[0] ? (
                    <img
                      src={listing.photos[0].url}
                      alt={listing.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <svg className="w-5 h-5 text-gray-200" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </div>
                  )}
                </div>

                {/* Details */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-[13px] font-semibold text-gray-900 truncate" style={{ letterSpacing: "-0.01em" }}>
                        {listing.title}
                      </h3>
                      <p className="text-[11px] text-gray-400 truncate mt-0.5">
                        {listing.address}
                      </p>
                    </div>
                    <div className={`flex items-center gap-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-full flex-shrink-0 ${st.bg} ${st.text}`}>
                      <div className={`w-1 h-1 rounded-full ${st.dot}`} />
                      {listing.status}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 mt-2 text-[12px]">
                    <span className="font-bold text-gray-900" style={{ letterSpacing: "-0.02em" }}>
                      {formatPrice(listing.price, listing.type)}
                    </span>
                    <span
                      className="text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-widest"
                      style={{ background: `${accent}12`, color: accent }}
                    >
                      {listing.type}
                    </span>
                    {listing.rooms && (
                      <span className="text-gray-400">{formatRooms(listing.rooms)} rooms</span>
                    )}
                    {listing.sizeSquareMeters && (
                      <span className="text-gray-400">{listing.sizeSquareMeters}m²</span>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex gap-1.5 flex-shrink-0 flex-wrap">
                  <Link
                    href={`/dashboard/listings/${listing.id}/edit`}
                    className="px-3 py-1.5 text-[12px] font-medium border border-gray-200 rounded-xl hover:bg-gray-50 text-gray-600 transition"
                  >
                    Edit
                  </Link>
                  {listing.type === "rent" && (
                    <Link
                      href={`/dashboard/listings/${listing.id}/utilities`}
                      className="px-3 py-1.5 text-[12px] font-medium border border-gray-200 rounded-xl hover:bg-gray-50 text-gray-600 transition"
                    >
                      Utilities
                    </Link>
                  )}
                  {listing.type === "rent" &&
                    (listing.status === "rented" ? (
                      <Link
                        href="/dashboard/leases"
                        className="px-3 py-1.5 text-[12px] font-semibold border border-indigo-200 bg-indigo-50 text-indigo-700 rounded-xl hover:bg-indigo-100 transition"
                      >
                        Transfer hub →
                      </Link>
                    ) : (
                      <Link
                        href={`/dashboard/leases/new?listingId=${listing.id}`}
                        className="px-3 py-1.5 text-[12px] font-semibold border border-indigo-200 bg-indigo-50 text-indigo-700 rounded-xl hover:bg-indigo-100 transition"
                      >
                        Mark rented
                      </Link>
                    ))}
                  <button
                    onClick={() => toggleStatus(listing.id, listing.status)}
                    className="px-3 py-1.5 text-[12px] font-medium border border-gray-200 rounded-xl hover:bg-gray-50 text-gray-600 transition"
                  >
                    {listing.status === "active" ? "Deactivate" : "Activate"}
                  </button>
                  <button
                    onClick={() => handleDelete(listing.id)}
                    disabled={deleting === listing.id}
                    className="px-3 py-1.5 text-[12px] font-medium border border-red-100 text-red-500 rounded-xl hover:bg-red-50 transition disabled:opacity-50"
                  >
                    {deleting === listing.id ? "..." : "Delete"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
