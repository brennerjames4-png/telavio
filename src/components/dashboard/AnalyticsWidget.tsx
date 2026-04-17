"use client";

import { useEffect, useState } from "react";

interface AnalyticsData {
  views7d: number;
  views30d: number;
  interactions7d: Record<string, number>;
  dailyViews: { date: string; count: number }[];
  topListings: { listingId: string; count: number }[];
}

export default function AnalyticsWidget() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/analytics/summary")
      .then((res) => res.json())
      .then((d) => {
        setData(d);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-gray-100 p-6">
        <div className="flex items-center gap-2 mb-4">
          <div className="w-5 h-5 rounded bg-gray-100 animate-pulse" />
          <div className="w-24 h-4 rounded bg-gray-100 animate-pulse" />
        </div>
        <div className="grid grid-cols-3 gap-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-16 rounded-xl bg-gray-50 animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  if (!data) return null;

  const whatsappClicks = data.interactions7d?.whatsapp_click || 0;
  const phoneClicks = data.interactions7d?.phone_click || 0;
  const listingClicks = data.interactions7d?.listing_click || 0;
  const totalContacts = whatsappClicks + phoneClicks;

  // Mini sparkline from daily views
  const maxDaily = Math.max(...(data.dailyViews.map((d) => d.count) || [1]), 1);

  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <svg
            className="w-4 h-4 text-indigo-500"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
            />
          </svg>
          <h2
            className="text-[13px] font-semibold text-gray-900"
            style={{ letterSpacing: "-0.01em" }}
          >
            Analytics
          </h2>
        </div>
        <span className="text-[10px] text-gray-400 uppercase tracking-widest">
          Last 7 days
        </span>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3 mb-4">
        <div className="text-center p-3 rounded-xl bg-gray-50 border border-gray-100">
          <div
            className="text-xl font-bold text-gray-900"
            style={{ letterSpacing: "-0.03em" }}
          >
            {data.views7d}
          </div>
          <div className="text-[9px] text-gray-400 uppercase tracking-widest font-medium mt-0.5">
            Views
          </div>
        </div>
        <div className="text-center p-3 rounded-xl bg-gray-50 border border-gray-100">
          <div
            className="text-xl font-bold text-gray-900"
            style={{ letterSpacing: "-0.03em" }}
          >
            {listingClicks}
          </div>
          <div className="text-[9px] text-gray-400 uppercase tracking-widest font-medium mt-0.5">
            Clicks
          </div>
        </div>
        <div className="text-center p-3 rounded-xl bg-gray-50 border border-gray-100">
          <div
            className="text-xl font-bold text-indigo-600"
            style={{ letterSpacing: "-0.03em" }}
          >
            {totalContacts}
          </div>
          <div className="text-[9px] text-gray-400 uppercase tracking-widest font-medium mt-0.5">
            Contacts
          </div>
        </div>
      </div>

      {/* Mini bar chart */}
      {data.dailyViews.length > 0 && (
        <div className="flex items-end gap-1 h-12">
          {data.dailyViews.map((d) => {
            const height = Math.max((d.count / maxDaily) * 100, 4);
            return (
              <div
                key={d.date}
                className="flex-1 rounded-t bg-indigo-100 transition-all hover:bg-indigo-200"
                style={{ height: `${height}%` }}
                title={`${d.date}: ${d.count} views`}
              />
            );
          })}
        </div>
      )}

      {/* 30-day total */}
      <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between">
        <span className="text-[11px] text-gray-400">Last 30 days</span>
        <span className="text-[12px] font-semibold text-gray-600">
          {data.views30d} total views
        </span>
      </div>
    </div>
  );
}
