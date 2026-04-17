"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";

type ElectricityProvider =
  | "iec"
  | "electra_power"
  | "cellcom_energy"
  | "pazgas_energy"
  | "hot_energy"
  | "amisragas_energy"
  | "bezeq_energy"
  | "partner_energy"
  | "other";

type GasProvider = "pazgas" | "amisragas" | "supergas" | "dorgas" | "other";

interface UtilityData {
  municipalityHe: string | null;
  currentPayerName: string | null;
  currentPayerIdNumber: string | null;
  currentPayerPhone: string | null;
  currentPayerEmail: string | null;
  electricityProvider: ElectricityProvider | null;
  electricityAccountNumber: string | null;
  electricityMeterNumber: string | null;
  waterCorporation: string | null;
  waterAccountNumber: string | null;
  waterMeterNumber: string | null;
  gasProvider: GasProvider | null;
  gasAccountNumber: string | null;
  arnonaAccountNumber: string | null;
}

const EMPTY: UtilityData = {
  municipalityHe: null,
  currentPayerName: null,
  currentPayerIdNumber: null,
  currentPayerPhone: null,
  currentPayerEmail: null,
  electricityProvider: null,
  electricityAccountNumber: null,
  electricityMeterNumber: null,
  waterCorporation: null,
  waterAccountNumber: null,
  waterMeterNumber: null,
  gasProvider: null,
  gasAccountNumber: null,
  arnonaAccountNumber: null,
};

const ELECTRICITY_OPTIONS: { value: ElectricityProvider; label: string }[] = [
  { value: "iec", label: "חברת החשמל (IEC)" },
  { value: "electra_power", label: "אלקטרה פאוור" },
  { value: "cellcom_energy", label: "סלקום אנרג׳י" },
  { value: "pazgas_energy", label: "פזגז אנרגיה" },
  { value: "hot_energy", label: "HOT אנרגיה" },
  { value: "amisragas_energy", label: "אמישראגז אנרגיה" },
  { value: "bezeq_energy", label: "בזק אנרגיה" },
  { value: "partner_energy", label: "פרטנר אנרגיה" },
  { value: "other", label: "אחר" },
];

const GAS_OPTIONS: { value: GasProvider; label: string }[] = [
  { value: "pazgas", label: "פזגז" },
  { value: "amisragas", label: "אמישראגז" },
  { value: "supergas", label: "סופרגז" },
  { value: "dorgas", label: "דורגז" },
  { value: "other", label: "אחר" },
];

export default function ListingUtilitiesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [data, setData] = useState<UtilityData>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch(`/api/listings/${id}/utilities`)
      .then((r) => r.json())
      .then((row) => {
        // Merge; row may only contain listingId if there's no saved data yet.
        setData({ ...EMPTY, ...row });
        setLoading(false);
      });
  }, [id]);

  function update<K extends keyof UtilityData>(key: K, value: UtilityData[K]) {
    setData((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await fetch(`/api/listings/${id}/utilities`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    setSaving(false);
    if (res.ok) {
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    }
  }

  if (loading) {
    return <div className="text-sm text-gray-400">Loading…</div>;
  }

  return (
    <div className="max-w-3xl">
      <div className="flex items-center gap-2 text-[12px] text-gray-400 mb-2">
        <Link
          href={`/dashboard/listings/${id}/edit`}
          className="hover:text-gray-900 transition"
        >
          ← Back to listing
        </Link>
      </div>
      <h1
        className="text-xl font-bold text-gray-900 mb-1"
        style={{ letterSpacing: "-0.02em" }}
      >
        Utility accounts
      </h1>
      <p className="text-[13px] text-gray-500 mb-6">
        Meter numbers, account numbers, and current payer details. Populated
        once per listing and reused for every tenant-transfer packet.
      </p>

      <form onSubmit={handleSave} className="space-y-8">
        {/* ── Municipality + current payer ─────────────────────────── */}
        <Section title="Property administration">
          <Field
            label="Municipality (Hebrew)"
            placeholder="תל אביב-יפו"
            value={data.municipalityHe}
            onChange={(v) => update("municipalityHe", v)}
            rtl
          />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field
              label="Current payer name"
              placeholder="שם בעל החשבון הנוכחי"
              value={data.currentPayerName}
              onChange={(v) => update("currentPayerName", v)}
              rtl
            />
            <Field
              label="Current payer ת.ז."
              placeholder="9 digits"
              value={data.currentPayerIdNumber}
              onChange={(v) => update("currentPayerIdNumber", v)}
              maxLength={9}
            />
            <Field
              label="Current payer phone"
              placeholder="050-…"
              value={data.currentPayerPhone}
              onChange={(v) => update("currentPayerPhone", v)}
            />
          </div>
          <Field
            label="Current payer email (for record copies)"
            placeholder="landlord@example.com"
            value={data.currentPayerEmail}
            onChange={(v) => update("currentPayerEmail", v)}
          />
        </Section>

        {/* ── Electricity ───────────────────────────────────────────── */}
        <Section title="Electricity (חשמל)">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-[12px] font-semibold text-gray-700 mb-1.5">
                Provider
              </label>
              <select
                value={data.electricityProvider ?? ""}
                onChange={(e) =>
                  update(
                    "electricityProvider",
                    (e.target.value || null) as ElectricityProvider | null
                  )
                }
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-[13px] focus:border-gray-900 focus:outline-none"
              >
                <option value="">—</option>
                {ELECTRICITY_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <Field
              label="Account number"
              value={data.electricityAccountNumber}
              onChange={(v) => update("electricityAccountNumber", v)}
            />
            <Field
              label="Meter number"
              value={data.electricityMeterNumber}
              onChange={(v) => update("electricityMeterNumber", v)}
            />
          </div>
        </Section>

        {/* ── Water ─────────────────────────────────────────────────── */}
        <Section title="Water (מים)">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field
              label="Water corporation"
              placeholder="מי אביבים / הגיחון…"
              value={data.waterCorporation}
              onChange={(v) => update("waterCorporation", v)}
              rtl
            />
            <Field
              label="Account number"
              value={data.waterAccountNumber}
              onChange={(v) => update("waterAccountNumber", v)}
            />
            <Field
              label="Meter number"
              value={data.waterMeterNumber}
              onChange={(v) => update("waterMeterNumber", v)}
            />
          </div>
        </Section>

        {/* ── Gas ───────────────────────────────────────────────────── */}
        <Section title="Gas (גז)">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-semibold text-gray-700 mb-1.5">
                Provider
              </label>
              <select
                value={data.gasProvider ?? ""}
                onChange={(e) =>
                  update(
                    "gasProvider",
                    (e.target.value || null) as GasProvider | null
                  )
                }
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-[13px] focus:border-gray-900 focus:outline-none"
              >
                <option value="">—</option>
                {GAS_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <Field
              label="Account number"
              value={data.gasAccountNumber}
              onChange={(v) => update("gasAccountNumber", v)}
            />
          </div>
        </Section>

        {/* ── Arnona ────────────────────────────────────────────────── */}
        <Section title="Arnona (ארנונה)">
          <Field
            label="Arnona property/contract number"
            value={data.arnonaAccountNumber}
            onChange={(v) => update("arnonaAccountNumber", v)}
          />
        </Section>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={saving}
            className="bg-gray-900 text-white px-5 py-2 rounded-xl text-[13px] font-semibold hover:bg-gray-800 transition disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save utility info"}
          </button>
          {saved && (
            <span className="text-[12px] text-emerald-600 font-medium">
              ✓ Saved
            </span>
          )}
        </div>
      </form>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border border-gray-100 rounded-2xl p-5 bg-white">
      <h2 className="text-[13px] font-bold text-gray-900 mb-4">{title}</h2>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  rtl,
  maxLength,
}: {
  label: string;
  value: string | null;
  onChange: (v: string | null) => void;
  placeholder?: string;
  rtl?: boolean;
  maxLength?: number;
}) {
  return (
    <div>
      <label className="block text-[12px] font-semibold text-gray-700 mb-1.5">
        {label}
      </label>
      <input
        type="text"
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || null)}
        placeholder={placeholder}
        dir={rtl ? "rtl" : "ltr"}
        maxLength={maxLength}
        className="w-full px-3 py-2 rounded-xl border border-gray-200 text-[13px] focus:border-gray-900 focus:outline-none"
      />
    </div>
  );
}
