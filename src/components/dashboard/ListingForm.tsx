"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import PhotoUploader from "./PhotoUploader";

interface ListingData {
  id?: string;
  title: string;
  description: string;
  type: "rent" | "sale";
  price: number | "";
  address: string;
  neighborhood: string;
  latitude: string;
  longitude: string;
  rooms: string;
  sizeSquareMeters: number | "";
  floor: number | "";
  totalFloors: number | "";
  hasElevator: boolean;
  hasParking: boolean;
  hasBalcony: boolean;
  hasMamad: boolean;
  isRenovated: boolean;
  yearBuilt: number | "";
  availableFrom: string;
  photos?: { id: string; url: string; key: string; sortOrder: number }[];
}

const defaultData: ListingData = {
  title: "",
  description: "",
  type: "rent",
  price: "",
  address: "",
  neighborhood: "",
  latitude: "",
  longitude: "",
  rooms: "",
  sizeSquareMeters: "",
  floor: "",
  totalFloors: "",
  hasElevator: false,
  hasParking: false,
  hasBalcony: false,
  hasMamad: false,
  isRenovated: false,
  yearBuilt: "",
  availableFrom: "",
};

const inputClass = "w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 placeholder:text-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition";

export default function ListingForm({
  initialData,
  mode,
}: {
  initialData?: ListingData;
  mode: "create" | "edit";
}) {
  const router = useRouter();
  const [data, setData] = useState<ListingData>(initialData || defaultData);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [geocoding, setGeocoding] = useState(false);

  function update(field: keyof ListingData, value: unknown) {
    setData((prev) => ({ ...prev, [field]: value }));
  }

  async function geocodeAddress() {
    if (!data.address) return;
    setGeocoding(true);
    try {
      const res = await fetch("/api/geocode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address: data.address }),
      });
      if (res.ok) {
        const result = await res.json();
        setData((prev) => ({
          ...prev,
          latitude: String(result.latitude),
          longitude: String(result.longitude),
        }));
      }
    } catch {
      // Silently fail geocoding
    } finally {
      setGeocoding(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);

    const payload = {
      title: data.title,
      description: data.description || undefined,
      type: data.type,
      price: Number(data.price),
      address: data.address,
      neighborhood: data.neighborhood || undefined,
      latitude: data.latitude,
      longitude: data.longitude,
      rooms: data.rooms || undefined,
      sizeSquareMeters: data.sizeSquareMeters ? Number(data.sizeSquareMeters) : undefined,
      floor: data.floor !== "" ? Number(data.floor) : undefined,
      totalFloors: data.totalFloors !== "" ? Number(data.totalFloors) : undefined,
      hasElevator: data.hasElevator,
      hasParking: data.hasParking,
      hasBalcony: data.hasBalcony,
      hasMamad: data.hasMamad,
      isRenovated: data.isRenovated,
      yearBuilt: data.yearBuilt ? Number(data.yearBuilt) : undefined,
      availableFrom: data.availableFrom || undefined,
    };

    try {
      const url =
        mode === "edit" ? `/api/listings/${data.id}` : "/api/listings";
      const method = mode === "edit" ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const body = await res.json();
        setError(body.error || "Failed to save");
        setSaving(false);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Something went wrong");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="flex items-center gap-2 bg-red-50 text-red-600 text-[13px] p-3 rounded-xl border border-red-100">
          <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
          </svg>
          {error}
        </div>
      )}

      {/* Basic Info */}
      <section className="bg-white rounded-2xl border border-gray-100 p-6 space-y-4">
        <h2 className="text-[11px] font-semibold text-gray-400 uppercase tracking-widest">Basic Info</h2>

        <div>
          <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-widest mb-2">
            Title *
          </label>
          <input
            type="text"
            value={data.title}
            onChange={(e) => update("title", e.target.value)}
            required
            className={inputClass}
            placeholder="e.g., Sunny 3-Room Apartment in Florentin"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-widest mb-2">
            Description
          </label>
          <textarea
            value={data.description}
            onChange={(e) => update("description", e.target.value)}
            rows={3}
            className={`${inputClass} resize-none`}
            placeholder="Describe the property..."
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-widest mb-2">
              Type *
            </label>
            <select
              value={data.type}
              onChange={(e) => update("type", e.target.value)}
              className={inputClass}
            >
              <option value="rent">Rent</option>
              <option value="sale">Sale</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-widest mb-2">
              Price (ILS) *
            </label>
            <input
              type="number"
              value={data.price}
              onChange={(e) => update("price", e.target.value ? Number(e.target.value) : "")}
              required
              min={0}
              className={inputClass}
              placeholder={data.type === "rent" ? "e.g., 5500" : "e.g., 2500000"}
            />
          </div>
        </div>
      </section>

      {/* Location */}
      <section className="bg-white rounded-2xl border border-gray-100 p-6 space-y-4">
        <h2 className="text-[11px] font-semibold text-gray-400 uppercase tracking-widest">Location</h2>

        <div>
          <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-widest mb-2">
            Address *
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={data.address}
              onChange={(e) => update("address", e.target.value)}
              required
              className={`flex-1 ${inputClass}`}
              placeholder="e.g., 15 Shabazi St, Neve Tzedek"
              dir="auto"
            />
            <button
              type="button"
              onClick={geocodeAddress}
              disabled={geocoding || !data.address}
              className="px-4 py-2 bg-gray-100 text-gray-600 text-[12px] font-medium rounded-xl hover:bg-gray-200 transition disabled:opacity-50 flex-shrink-0"
            >
              {geocoding ? (
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
              ) : (
                <span className="flex items-center gap-1">
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  Geocode
                </span>
              )}
            </button>
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-widest mb-2">
            Neighborhood
          </label>
          <input
            type="text"
            value={data.neighborhood}
            onChange={(e) => update("neighborhood", e.target.value)}
            className={inputClass}
            placeholder="e.g., Florentin, Neve Tzedek, Lev Ha'ir"
            dir="auto"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-widest mb-2">
              Latitude *
            </label>
            <input
              type="text"
              value={data.latitude}
              onChange={(e) => update("latitude", e.target.value)}
              required
              className={`${inputClass} font-mono text-[13px]`}
              placeholder="32.0853"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-widest mb-2">
              Longitude *
            </label>
            <input
              type="text"
              value={data.longitude}
              onChange={(e) => update("longitude", e.target.value)}
              required
              className={`${inputClass} font-mono text-[13px]`}
              placeholder="34.7818"
            />
          </div>
        </div>
      </section>

      {/* Property Details */}
      <section className="bg-white rounded-2xl border border-gray-100 p-6 space-y-4">
        <h2 className="text-[11px] font-semibold text-gray-400 uppercase tracking-widest">Property Details</h2>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-widest mb-2">
              Rooms
            </label>
            <input
              type="number"
              step="0.5"
              value={data.rooms}
              onChange={(e) => update("rooms", e.target.value)}
              className={inputClass}
              placeholder="3.5"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-widest mb-2">
              Size (m²)
            </label>
            <input
              type="number"
              value={data.sizeSquareMeters}
              onChange={(e) => update("sizeSquareMeters", e.target.value ? Number(e.target.value) : "")}
              className={inputClass}
              placeholder="80"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-widest mb-2">
              Floor
            </label>
            <input
              type="number"
              value={data.floor}
              onChange={(e) => update("floor", e.target.value ? Number(e.target.value) : "")}
              className={inputClass}
              placeholder="0"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-widest mb-2">
              Total Floors
            </label>
            <input
              type="number"
              value={data.totalFloors}
              onChange={(e) => update("totalFloors", e.target.value ? Number(e.target.value) : "")}
              className={inputClass}
              placeholder="5"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-widest mb-2">
              Year Built
            </label>
            <input
              type="number"
              value={data.yearBuilt}
              onChange={(e) => update("yearBuilt", e.target.value ? Number(e.target.value) : "")}
              className={inputClass}
              placeholder="2020"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-gray-400 uppercase tracking-widest mb-2">
              Available From
            </label>
            <input
              type="date"
              value={data.availableFrom}
              onChange={(e) => update("availableFrom", e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        {/* Checkboxes */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2">
          {[
            { key: "hasElevator", label: "Elevator" },
            { key: "hasParking", label: "Parking" },
            { key: "hasBalcony", label: "Balcony" },
            { key: "hasMamad", label: "Mamad (ממ\"ד)" },
            { key: "isRenovated", label: "Renovated" },
          ].map(({ key, label }) => (
            <label key={key} className="flex items-center gap-2.5 text-[13px] text-gray-600 p-2.5 rounded-xl hover:bg-gray-50 transition cursor-pointer">
              <input
                type="checkbox"
                checked={data[key as keyof ListingData] as boolean}
                onChange={(e) => update(key as keyof ListingData, e.target.checked)}
                className="rounded border-gray-300 text-gray-900 focus:ring-indigo-500 w-4 h-4"
              />
              {label}
            </label>
          ))}
        </div>
      </section>

      {/* Photos */}
      {mode === "edit" && data.id && (
        <section className="bg-white rounded-2xl border border-gray-100 p-6">
          <PhotoUploader listingId={data.id} photos={data.photos || []} />
        </section>
      )}

      {/* Submit */}
      <div className="flex gap-3">
        <button
          type="submit"
          disabled={saving}
          className="bg-gray-900 text-white px-6 py-2.5 rounded-xl text-[13px] font-semibold hover:bg-gray-800 transition disabled:opacity-50"
        >
          {saving ? (
            <span className="flex items-center gap-2">
              <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Saving...
            </span>
          ) : mode === "create" ? "Create Listing" : "Save Changes"}
        </button>
        <button
          type="button"
          onClick={() => router.back()}
          className="px-6 py-2.5 border border-gray-200 rounded-xl text-[13px] font-medium text-gray-600 hover:bg-gray-50 transition"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
