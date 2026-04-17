"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

interface ListingOption {
  id: string;
  title: string;
  address: string;
  price: number;
  type: "rent" | "sale";
  status: string;
}

interface TenantDraft {
  fullName: string;
  idNumber: string;
  phone: string;
  email: string;
}

function emptyTenant(): TenantDraft {
  return { fullName: "", idNumber: "", phone: "", email: "" };
}

function NewLeaseInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preselectedListingId = searchParams.get("listingId");

  const [listings, setListings] = useState<ListingOption[]>([]);
  const [listingId, setListingId] = useState(preselectedListingId ?? "");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [monthlyRent, setMonthlyRent] = useState<string>("");
  const [notes, setNotes] = useState("");
  const [tenantList, setTenantList] = useState<TenantDraft[]>([emptyTenant()]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const r = await fetch("/api/listings");
      const rows = (await r.json()) as ListingOption[];
      if (!active) return;
      const opts = rows.map((row) => ({
        id: row.id,
        title: row.title,
        address: row.address,
        price: row.price,
        type: row.type,
        status: row.status,
      }));
      setListings(opts);
      // If we landed here with ?listingId=X (the "Mark rented" CTA path),
      // pre-fill the monthly rent from that listing's price so the agent
      // doesn't re-type something already stored on the listing.
      if (preselectedListingId) {
        const preselected = opts.find((l) => l.id === preselectedListingId);
        if (preselected && preselected.type === "rent") {
          setMonthlyRent((v) => v || String(preselected.price));
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [preselectedListingId]);

  // Default the rent to the listing's price the first time a listing is chosen.
  function handleListingChange(newListingId: string) {
    setListingId(newListingId);
    if (!monthlyRent) {
      const listing = listings.find((l) => l.id === newListingId);
      if (listing && listing.type === "rent") {
        setMonthlyRent(String(listing.price));
      }
    }
  }

  function updateTenant(i: number, key: keyof TenantDraft, value: string) {
    setTenantList((prev) =>
      prev.map((t, idx) => (idx === i ? { ...t, [key]: value } : t))
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!listingId) {
      setError("Choose a listing first.");
      return;
    }
    if (!startDate) {
      setError("Lease start date is required.");
      return;
    }
    const primary = tenantList[0];
    if (!primary?.fullName.trim()) {
      setError("At least one tenant with a full name is required.");
      return;
    }

    setSubmitting(true);
    const res = await fetch("/api/leases", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        listingId,
        startDate,
        endDate: endDate || undefined,
        monthlyRent: monthlyRent ? Number(monthlyRent) : undefined,
        notes: notes || undefined,
        status: "active",
        tenants: tenantList
          .filter((t) => t.fullName.trim())
          .map((t) => ({
            fullName: t.fullName.trim(),
            idNumber: t.idNumber.trim() || undefined,
            phone: t.phone.trim() || undefined,
            email: t.email.trim() || undefined,
          })),
      }),
    });
    setSubmitting(false);

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      setError(err.error ?? "Could not create lease.");
      return;
    }

    const { id } = await res.json();
    router.push(`/dashboard/leases/${id}`);
  }

  return (
    <div className="max-w-2xl">
      <div className="flex items-center gap-2 text-[12px] text-gray-400 mb-2">
        <Link
          href="/dashboard/leases"
          className="hover:text-gray-900 transition"
        >
          ← All leases
        </Link>
      </div>
      <h1
        className="text-xl font-bold text-gray-900 mb-1"
        style={{ letterSpacing: "-0.02em" }}
      >
        New lease
      </h1>
      <p className="text-[13px] text-gray-500 mb-6">
        Marks the listing as rented and opens the utility-transfer hub.
      </p>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="border border-gray-100 rounded-2xl p-5 bg-white space-y-4">
          <div>
            <label className="block text-[12px] font-semibold text-gray-700 mb-1.5">
              Listing
            </label>
            <select
              value={listingId}
              onChange={(e) => handleListingChange(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-[13px] focus:border-gray-900 focus:outline-none"
              required
            >
              <option value="">— Select a listing —</option>
              {listings
                .filter((l) => l.type === "rent")
                .map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title} — {l.address}
                  </option>
                ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-semibold text-gray-700 mb-1.5">
                Start date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-[13px] focus:border-gray-900 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-gray-700 mb-1.5">
                End date (optional)
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-[13px] focus:border-gray-900 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-gray-700 mb-1.5">
              Monthly rent (ILS)
            </label>
            <input
              type="number"
              min={0}
              value={monthlyRent}
              onChange={(e) => setMonthlyRent(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-[13px] focus:border-gray-900 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-gray-700 mb-1.5">
              Notes
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-[13px] focus:border-gray-900 focus:outline-none"
            />
          </div>
        </div>

        <div className="border border-gray-100 rounded-2xl p-5 bg-white">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[13px] font-bold text-gray-900">Tenants</h2>
            <button
              type="button"
              onClick={() =>
                setTenantList((prev) => [...prev, emptyTenant()])
              }
              className="text-[12px] font-semibold text-indigo-600 hover:text-indigo-500 transition"
            >
              + Add co-tenant
            </button>
          </div>
          <p className="text-[12px] text-gray-400 mb-4">
            The first tenant is the primary payer on generated forms.
          </p>

          <div className="space-y-4">
            {tenantList.map((t, i) => (
              <div
                key={i}
                className="rounded-xl border border-gray-100 bg-gray-50/50 p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">
                    {i === 0 ? "Primary tenant" : `Co-tenant ${i + 1}`}
                  </span>
                  {i > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setTenantList((prev) =>
                          prev.filter((_, idx) => idx !== i)
                        )
                      }
                      className="text-[11px] font-semibold text-gray-400 hover:text-red-500 transition"
                    >
                      Remove
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  placeholder="שם מלא / Full name"
                  value={t.fullName}
                  onChange={(e) => updateTenant(i, "fullName", e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white text-[13px] focus:border-gray-900 focus:outline-none"
                  dir="rtl"
                />
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <input
                    type="text"
                    placeholder="ת.ז. (9 digits)"
                    value={t.idNumber}
                    onChange={(e) =>
                      updateTenant(i, "idNumber", e.target.value)
                    }
                    maxLength={9}
                    className="px-3 py-2 rounded-xl border border-gray-200 bg-white text-[13px] focus:border-gray-900 focus:outline-none"
                  />
                  <input
                    type="tel"
                    placeholder="Phone"
                    value={t.phone}
                    onChange={(e) => updateTenant(i, "phone", e.target.value)}
                    className="px-3 py-2 rounded-xl border border-gray-200 bg-white text-[13px] focus:border-gray-900 focus:outline-none"
                  />
                  <input
                    type="email"
                    placeholder="Email"
                    value={t.email}
                    onChange={(e) => updateTenant(i, "email", e.target.value)}
                    className="px-3 py-2 rounded-xl border border-gray-200 bg-white text-[13px] focus:border-gray-900 focus:outline-none"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-600">
            {error}
          </div>
        )}

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={submitting}
            className="bg-gray-900 text-white px-5 py-2 rounded-xl text-[13px] font-semibold hover:bg-gray-800 transition disabled:opacity-50"
          >
            {submitting ? "Creating…" : "Create lease & open transfer hub"}
          </button>
          <Link
            href="/dashboard/leases"
            className="text-[13px] font-medium text-gray-400 hover:text-gray-900 transition"
          >
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}

export default function NewLeasePage() {
  return (
    <Suspense fallback={<div className="text-sm text-gray-400">Loading…</div>}>
      <NewLeaseInner />
    </Suspense>
  );
}
