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
    <form onSubmit={handleSubmit} className="max-w-3xl space-y-8">
      {error && (
        <div className="bg-red-50 text-red-600 text-sm p-3 rounded-lg">
          {error}
        </div>
      )}

      {/* Basic Info */}
      <section className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
        <h2 className="text-lg font-semibold text-gray-900">Basic Info</h2>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Title *
          </label>
          <input
            type="text"
            value={data.title}
            onChange={(e) => update("title", e.target.value)}
            required
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="e.g., Sunny 3-Room Apartment in Florentin"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Description
          </label>
          <textarea
            value={data.description}
            onChange={(e) => update("description", e.target.value)}
            rows={3}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Describe the property..."
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Type *
            </label>
            <select
              value={data.type}
              onChange={(e) => update("type", e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="rent">Rent</option>
              <option value="sale">Sale</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Price (ILS) *
            </label>
            <input
              type="number"
              value={data.price}
              onChange={(e) => update("price", e.target.value ? Number(e.target.value) : "")}
              required
              min={0}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder={data.type === "rent" ? "e.g., 5500" : "e.g., 2500000"}
            />
          </div>
        </div>
      </section>

      {/* Location */}
      <section className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
        <h2 className="text-lg font-semibold text-gray-900">Location</h2>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Address *
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={data.address}
              onChange={(e) => update("address", e.target.value)}
              required
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="e.g., 15 Shabazi St, Neve Tzedek"
              dir="auto"
            />
            <button
              type="button"
              onClick={geocodeAddress}
              disabled={geocoding || !data.address}
              className="px-4 py-2 bg-gray-100 text-gray-700 text-sm rounded-lg hover:bg-gray-200 transition disabled:opacity-50"
            >
              {geocoding ? "..." : "Geocode"}
            </button>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Neighborhood
          </label>
          <input
            type="text"
            value={data.neighborhood}
            onChange={(e) => update("neighborhood", e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="e.g., Florentin, Neve Tzedek, Lev Ha'ir"
            dir="auto"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Latitude *
            </label>
            <input
              type="text"
              value={data.latitude}
              onChange={(e) => update("latitude", e.target.value)}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="32.0853"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Longitude *
            </label>
            <input
              type="text"
              value={data.longitude}
              onChange={(e) => update("longitude", e.target.value)}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="34.7818"
            />
          </div>
        </div>
      </section>

      {/* Property Details */}
      <section className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
        <h2 className="text-lg font-semibold text-gray-900">Property Details</h2>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Rooms
            </label>
            <input
              type="number"
              step="0.5"
              value={data.rooms}
              onChange={(e) => update("rooms", e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="3.5"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Size (m²)
            </label>
            <input
              type="number"
              value={data.sizeSquareMeters}
              onChange={(e) => update("sizeSquareMeters", e.target.value ? Number(e.target.value) : "")}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="80"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Floor
            </label>
            <input
              type="number"
              value={data.floor}
              onChange={(e) => update("floor", e.target.value ? Number(e.target.value) : "")}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="0"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Total Floors
            </label>
            <input
              type="number"
              value={data.totalFloors}
              onChange={(e) => update("totalFloors", e.target.value ? Number(e.target.value) : "")}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="5"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Year Built
            </label>
            <input
              type="number"
              value={data.yearBuilt}
              onChange={(e) => update("yearBuilt", e.target.value ? Number(e.target.value) : "")}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="2020"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Available From
            </label>
            <input
              type="date"
              value={data.availableFrom}
              onChange={(e) => update("availableFrom", e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Checkboxes */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
          {[
            { key: "hasElevator", label: "Elevator" },
            { key: "hasParking", label: "Parking" },
            { key: "hasBalcony", label: "Balcony" },
            { key: "hasMamad", label: "Mamad (ממ\"ד)" },
            { key: "isRenovated", label: "Renovated" },
          ].map(({ key, label }) => (
            <label key={key} className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={data[key as keyof ListingData] as boolean}
                onChange={(e) => update(key as keyof ListingData, e.target.checked)}
                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              {label}
            </label>
          ))}
        </div>
      </section>

      {/* Photos (only in edit mode, after listing is created) */}
      {mode === "edit" && data.id && (
        <section className="bg-white rounded-xl border border-gray-200 p-6">
          <PhotoUploader listingId={data.id} photos={data.photos || []} />
        </section>
      )}

      {/* Submit */}
      <div className="flex gap-3">
        <button
          type="submit"
          disabled={saving}
          className="bg-blue-600 text-white px-6 py-2.5 rounded-lg font-medium hover:bg-blue-700 transition disabled:opacity-50"
        >
          {saving
            ? "Saving..."
            : mode === "create"
            ? "Create Listing"
            : "Save Changes"}
        </button>
        <button
          type="button"
          onClick={() => router.back()}
          className="px-6 py-2.5 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
