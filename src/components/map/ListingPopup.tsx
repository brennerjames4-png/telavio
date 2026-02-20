"use client";

import { Popup } from "react-map-gl/maplibre";
import { formatPrice } from "@/lib/utils";

interface Photo {
  id: string;
  url: string;
}

interface ListingPopupProps {
  listing: {
    id: string;
    title: string;
    address: string;
    price: number;
    type: "rent" | "sale";
    rooms: string | null;
    sizeSquareMeters: number | null;
    latitude: string;
    longitude: string;
    photos: Photo[];
  };
  onClose: () => void;
  onViewDetails: (id: string) => void;
}

export default function ListingPopup({
  listing,
  onClose,
  onViewDetails,
}: ListingPopupProps) {
  return (
    <Popup
      latitude={Number(listing.latitude)}
      longitude={Number(listing.longitude)}
      anchor="bottom"
      onClose={onClose}
      closeOnClick={false}
      offset={20}
      className="listing-popup"
    >
      <div className="w-56">
        {listing.photos[0] && (
          <img
            src={listing.photos[0].url}
            alt={listing.title}
            className="w-full h-32 object-cover rounded-t-lg"
          />
        )}
        <div className="p-3">
          <div className="flex items-center gap-2 mb-1">
            <span className="font-bold text-gray-900">
              {formatPrice(listing.price, listing.type)}
            </span>
            <span
              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                listing.type === "rent"
                  ? "bg-green-100 text-green-700"
                  : "bg-blue-100 text-blue-700"
              }`}
            >
              {listing.type}
            </span>
          </div>
          <p className="text-sm text-gray-600 truncate">{listing.address}</p>
          <div className="flex items-center gap-3 text-xs text-gray-500 mt-1">
            {listing.rooms && <span>{listing.rooms} rooms</span>}
            {listing.sizeSquareMeters && (
              <span>{listing.sizeSquareMeters} m²</span>
            )}
          </div>
          <button
            onClick={() => onViewDetails(listing.id)}
            className="mt-2 w-full text-center text-sm text-blue-600 hover:text-blue-700 font-medium"
          >
            View Details
          </button>
        </div>
      </div>
    </Popup>
  );
}
