"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import ListingsTable from "@/components/dashboard/ListingsTable";
import AnalyticsWidget from "@/components/dashboard/AnalyticsWidget";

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
    <div className="max-w-5xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-900" style={{ letterSpacing: "-0.02em" }}>My Listings</h1>
          {session?.user?.slug && (
            <p className="text-[12px] text-gray-400 mt-1 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
              Public map:{" "}
              <Link
                href={`/${session.user.slug}`}
                target="_blank"
                className="text-gray-500 hover:text-indigo-600 font-medium transition"
              >
                /{session.user.slug}
              </Link>
            </p>
          )}
        </div>
        <Link
          href="/dashboard/listings/new"
          className="inline-flex items-center gap-1.5 bg-gray-900 text-white px-4 py-2 rounded-xl text-[13px] font-semibold hover:bg-gray-800 transition"
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          Add Listing
        </Link>
      </div>

      {/* Analytics */}
      <div className="mb-6">
        <AnalyticsWidget />
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <svg className="animate-spin h-5 w-5 text-gray-300" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
        </div>
      ) : (
        <ListingsTable listings={listings} />
      )}
    </div>
  );
}
