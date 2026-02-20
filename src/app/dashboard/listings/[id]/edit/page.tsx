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
    return <div className="text-center py-16 text-gray-500">Loading...</div>;
  }

  if (error || !listing) {
    return (
      <div className="text-center py-16 text-red-600">{error || "Not found"}</div>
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
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Edit Listing</h1>
      <ListingForm initialData={formData} mode="edit" />
    </div>
  );
}
