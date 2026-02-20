"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import ListingsTable from "@/components/dashboard/ListingsTable";

export default function DashboardPage() {
  const { data: session } = useSession();
  const [listings, setListings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/listings")
      .then((res) => res.json())
      .then((data) => {
        setListings(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">My Listings</h1>
          {session?.user?.slug && (
            <p className="text-sm text-gray-500 mt-1">
              Public map:{" "}
              <Link
                href={`/${session.user.slug}`}
                target="_blank"
                className="text-blue-600 hover:underline"
              >
                /{session.user.slug}
              </Link>
            </p>
          )}
        </div>
        <Link
          href="/dashboard/listings/new"
          className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition"
        >
          + Add Listing
        </Link>
      </div>

      {loading ? (
        <div className="text-center py-16 text-gray-500">Loading...</div>
      ) : (
        <ListingsTable listings={listings} />
      )}
    </div>
  );
}
