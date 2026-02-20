"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatPrice } from "@/lib/utils";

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

  const statusColors: Record<string, string> = {
    active: "bg-green-100 text-green-700",
    inactive: "bg-gray-100 text-gray-600",
    rented: "bg-purple-100 text-purple-700",
    sold: "bg-blue-100 text-blue-700",
  };

  return (
    <div>
      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-6">
        <div className="flex rounded-lg border border-gray-200 overflow-hidden">
          {(["all", "rent", "sale"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setFilter(t)}
              className={`px-4 py-2 text-sm font-medium transition ${
                filter === t
                  ? "bg-blue-600 text-white"
                  : "bg-white text-gray-600 hover:bg-gray-50"
              }`}
            >
              {t === "all" ? "All" : t === "rent" ? "Rent" : "Sale"}
            </button>
          ))}
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="rented">Rented</option>
          <option value="sold">Sold</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-xl border border-gray-200">
          <p className="text-gray-500 mb-4">No listings found</p>
          <Link
            href="/dashboard/listings/new"
            className="text-blue-600 hover:underline font-medium"
          >
            Add your first listing
          </Link>
        </div>
      ) : (
        <div className="grid gap-4">
          {filtered.map((listing) => (
            <div
              key={listing.id}
              className="bg-white rounded-xl border border-gray-200 p-4 flex flex-col sm:flex-row gap-4 items-start"
            >
              {/* Thumbnail */}
              <div className="w-full sm:w-24 h-20 bg-gray-100 rounded-lg overflow-hidden flex-shrink-0">
                {listing.photos[0] ? (
                  <img
                    src={listing.photos[0].url}
                    alt={listing.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-gray-400 text-xs">
                    No photo
                  </div>
                )}
              </div>

              {/* Details */}
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-gray-900 truncate">
                      {listing.title}
                    </h3>
                    <p className="text-sm text-gray-500 truncate">
                      {listing.address}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-medium px-2 py-1 rounded-full flex-shrink-0 ${
                      statusColors[listing.status]
                    }`}
                  >
                    {listing.status}
                  </span>
                </div>
                <div className="flex items-center gap-4 mt-2 text-sm text-gray-600">
                  <span className="font-semibold text-gray-900">
                    {formatPrice(listing.price, listing.type)}
                  </span>
                  <span
                    className={`text-xs font-medium px-2 py-0.5 rounded ${
                      listing.type === "rent"
                        ? "bg-green-50 text-green-700"
                        : "bg-blue-50 text-blue-700"
                    }`}
                  >
                    {listing.type}
                  </span>
                  {listing.rooms && <span>{listing.rooms} rooms</span>}
                  {listing.sizeSquareMeters && (
                    <span>{listing.sizeSquareMeters} m²</span>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-2 flex-shrink-0">
                <Link
                  href={`/dashboard/listings/${listing.id}/edit`}
                  className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg hover:bg-gray-50 transition"
                >
                  Edit
                </Link>
                <button
                  onClick={() => toggleStatus(listing.id, listing.status)}
                  className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg hover:bg-gray-50 transition"
                >
                  {listing.status === "active" ? "Deactivate" : "Activate"}
                </button>
                <button
                  onClick={() => handleDelete(listing.id)}
                  disabled={deleting === listing.id}
                  className="px-3 py-1.5 text-sm border border-red-200 text-red-600 rounded-lg hover:bg-red-50 transition disabled:opacity-50"
                >
                  {deleting === listing.id ? "..." : "Delete"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
