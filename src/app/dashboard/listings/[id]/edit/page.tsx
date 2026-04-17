"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import ListingForm from "@/components/dashboard/ListingForm";

export default function EditListingPage() {
  const params = useParams();
  const [listing, setListing] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`/api/listings/${params.id}`)
      .then((res) => {
        if (!res.ok) throw new Error("Not found");
        return res.json();
      })
      .then((data) => {
        setListing(data);
        setLoading(false);
      })
      .catch(() => {
        setError("Listing not found");
        setLoading(false);
      });
  }, [params.id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <svg className="animate-spin h-5 w-5 text-gray-300" viewBox="0 0 24 24" fill="none">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
      </div>
    );
  }

  if (error || !listing) {
    return (
      <div className="text-center py-20">
        <p className="text-[13px] text-red-500">{error || "Not found"}</p>
      </div>
    );
  }

  const formData = {
    id: listing.id,
    title: listing.title,
    description: listing.description || "",
    type: listing.type,
    price: listing.price,
    address: listing.address,
    neighborhood: listing.neighborhood || "",
    latitude: listing.latitude,
    longitude: listing.longitude,
    rooms: listing.rooms || "",
    sizeSquareMeters: listing.sizeSquareMeters || "",
    floor: listing.floor ?? "",
    totalFloors: listing.totalFloors ?? "",
    hasElevator: listing.hasElevator || false,
    hasParking: listing.hasParking || false,
    hasBalcony: listing.hasBalcony || false,
    hasMamad: listing.hasMamad || false,
    isRenovated: listing.isRenovated || false,
    yearBuilt: listing.yearBuilt || "",
    availableFrom: listing.availableFrom
      ? new Date(listing.availableFrom).toISOString().split("T")[0]
      : "",
    photos: listing.photos || [],
  };

  return (
    <div className="max-w-3xl">
      <h1 className="text-xl font-bold text-gray-900 mb-6" style={{ letterSpacing: "-0.02em" }}>Edit Listing</h1>
      <ListingForm initialData={formData} mode="edit" />
    </div>
  );
}
