"use client";

import { useState } from "react";
import { formatPrice } from "@/lib/utils";

interface Photo {
  id: string;
  url: string;
}

interface Listing {
  id: string;
  title: string;
  description: string | null;
  address: string;
  neighborhood: string | null;
  price: number;
  type: "rent" | "sale";
  rooms: string | null;
  sizeSquareMeters: number | null;
  floor: number | null;
  totalFloors: number | null;
  hasElevator: boolean;
  hasParking: boolean;
  hasBalcony: boolean;
  hasMamad: boolean;
  isRenovated: boolean;
  yearBuilt: number | null;
  photos: Photo[];
}

export default function ListingDetailPanel({
  listing,
  agentPhone,
  brandColor,
  onClose,
}: {
  listing: Listing;
  agentPhone?: string | null;
  brandColor?: string;
  onClose: () => void;
}) {
  const [photoIndex, setPhotoIndex] = useState(0);
  const photos = listing.photos || [];

  const features = [
    listing.hasElevator && "Elevator",
    listing.hasParking && "Parking",
    listing.hasBalcony && "Balcony",
    listing.hasMamad && "Mamad (ממ\"ד)",
    listing.isRenovated && "Renovated",
  ].filter(Boolean);

  const whatsappNumber = agentPhone?.replace(/[^0-9]/g, "");
  const whatsappLink = whatsappNumber
    ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
        `Hi, I'm interested in the property at ${listing.address}`
      )}`
    : null;

  return (
    <div className="fixed inset-y-0 right-0 w-full sm:w-96 bg-white shadow-2xl z-50 overflow-y-auto">
      {/* Close button */}
      <button
        onClick={onClose}
        className="absolute top-4 right-4 z-10 w-8 h-8 bg-white/90 rounded-full flex items-center justify-center shadow text-gray-600 hover:text-gray-900"
      >
        &times;
      </button>

      {/* Photo gallery */}
      {photos.length > 0 ? (
        <div className="relative">
          <img
            src={photos[photoIndex].url}
            alt={listing.title}
            className="w-full h-64 object-cover"
          />
          {photos.length > 1 && (
            <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1">
              {photos.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setPhotoIndex(i)}
                  className={`w-2 h-2 rounded-full transition ${
                    i === photoIndex ? "bg-white" : "bg-white/50"
                  }`}
                />
              ))}
            </div>
          )}
          {photos.length > 1 && (
            <>
              <button
                onClick={() =>
                  setPhotoIndex((i) => (i > 0 ? i - 1 : photos.length - 1))
                }
                className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-white/80 rounded-full flex items-center justify-center text-gray-600"
              >
                &#8249;
              </button>
              <button
                onClick={() =>
                  setPhotoIndex((i) => (i < photos.length - 1 ? i + 1 : 0))
                }
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-white/80 rounded-full flex items-center justify-center text-gray-600"
              >
                &#8250;
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="w-full h-48 bg-gray-100 flex items-center justify-center text-gray-400">
          No photos
        </div>
      )}

      {/* Details */}
      <div className="p-6 space-y-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span
              className="text-2xl font-bold"
              style={{ color: brandColor || "#1f2937" }}
            >
              {formatPrice(listing.price, listing.type)}
            </span>
            <span
              className={`text-xs font-semibold px-2 py-1 rounded ${
                listing.type === "rent"
                  ? "bg-green-100 text-green-700"
                  : "bg-blue-100 text-blue-700"
              }`}
            >
              {listing.type === "rent" ? "For Rent" : "For Sale"}
            </span>
          </div>
          <h2 className="text-lg font-semibold text-gray-900">
            {listing.title}
          </h2>
          <p className="text-sm text-gray-500">{listing.address}</p>
          {listing.neighborhood && (
            <p className="text-sm text-gray-400">{listing.neighborhood}</p>
          )}
        </div>

        {/* Quick stats */}
        <div className="grid grid-cols-3 gap-3">
          {listing.rooms && (
            <div className="text-center p-3 bg-gray-50 rounded-lg">
              <div className="text-lg font-bold text-gray-900">
                {listing.rooms}
              </div>
              <div className="text-xs text-gray-500">Rooms</div>
            </div>
          )}
          {listing.sizeSquareMeters && (
            <div className="text-center p-3 bg-gray-50 rounded-lg">
              <div className="text-lg font-bold text-gray-900">
                {listing.sizeSquareMeters}
              </div>
              <div className="text-xs text-gray-500">m²</div>
            </div>
          )}
          {listing.floor !== null && (
            <div className="text-center p-3 bg-gray-50 rounded-lg">
              <div className="text-lg font-bold text-gray-900">
                {listing.floor}
                {listing.totalFloors ? `/${listing.totalFloors}` : ""}
              </div>
              <div className="text-xs text-gray-500">Floor</div>
            </div>
          )}
        </div>

        {/* Description */}
        {listing.description && (
          <div>
            <h3 className="font-medium text-gray-900 mb-1">Description</h3>
            <p className="text-sm text-gray-600 whitespace-pre-wrap" dir="auto">
              {listing.description}
            </p>
          </div>
        )}

        {/* Features */}
        {features.length > 0 && (
          <div>
            <h3 className="font-medium text-gray-900 mb-2">Features</h3>
            <div className="flex flex-wrap gap-2">
              {features.map((f) => (
                <span
                  key={f as string}
                  className="px-3 py-1 bg-gray-100 text-gray-700 text-sm rounded-full"
                >
                  {f}
                </span>
              ))}
            </div>
          </div>
        )}

        {listing.yearBuilt && (
          <p className="text-sm text-gray-500">
            Year built: {listing.yearBuilt}
          </p>
        )}

        {/* Contact */}
        <div className="pt-4 border-t border-gray-200 space-y-2">
          {agentPhone && (
            <a
              href={`tel:${agentPhone}`}
              className="block w-full text-center py-2.5 border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50 transition"
            >
              Call Agent
            </a>
          )}
          {whatsappLink && (
            <a
              href={whatsappLink}
              target="_blank"
              rel="noopener noreferrer"
              className="block w-full text-center py-2.5 rounded-lg text-white font-medium transition"
              style={{ backgroundColor: brandColor || "#25D366" }}
            >
              WhatsApp
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
