"use client";

import { Popup } from "react-map-gl/maplibre";
import { formatPrice, formatRooms } from "@/lib/utils";

interface Photo { id: string; url: string; }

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
  const accent = listing.type === "rent" ? "#10b981" : "#8b5cf6";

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
      <div className="w-64">
        <div className="relative">
          {listing.photos[0] ? (
            <img src={listing.photos[0].url} alt={listing.title} className="w-full h-36 object-cover" />
          ) : (
            <div className="w-full h-28 bg-gray-100 flex items-center justify-center">
              <svg className="w-8 h-8 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent pointer-events-none" />
          <button onClick={(e) => { e.stopPropagation(); onClose(); }}
            className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/30 backdrop-blur-sm flex items-center justify-center hover:bg-black/50 transition">
            <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
          <span className="absolute top-2 left-2 text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-widest"
            style={{ background: `${accent}20`, color: accent, border: `1px solid ${accent}30` }}>
            {listing.type === "rent" ? "Rent" : "Sale"}
          </span>
          <div className="absolute bottom-2 left-2.5">
            <span className="text-base font-bold text-white drop-shadow-lg" style={{ letterSpacing: "-0.02em" }}>
              {formatPrice(listing.price, listing.type)}
            </span>
          </div>
        </div>
        <div className="p-3">
          <p className="text-[13px] font-medium text-gray-900 truncate mb-1">{listing.address}</p>
          <div className="flex items-center gap-3 text-[11px] text-gray-500 mb-3">
            {listing.rooms && <span>{formatRooms(listing.rooms)} rooms</span>}
            {listing.sizeSquareMeters && <span>{listing.sizeSquareMeters}m²</span>}
          </div>
          <button onClick={() => onViewDetails(listing.id)}
            className="w-full text-center text-[11px] py-2 rounded-lg font-semibold transition-all tracking-wide"
            style={{ background: `${accent}12`, color: accent, border: `1px solid ${accent}30` }}>
            View Details
          </button>
        </div>
      </div>
    </Popup>
  );
}
