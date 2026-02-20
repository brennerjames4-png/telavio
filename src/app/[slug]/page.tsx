"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useParams } from "next/navigation";
import dynamic from "next/dynamic";
import type { MapRef } from "react-map-gl/maplibre";
import ListingMarker from "@/components/map/ListingMarker";
import ListingPopup from "@/components/map/ListingPopup";
import ListingDetailPanel from "@/components/map/ListingDetailPanel";
import { formatPrice } from "@/lib/utils";

// Dynamic import to avoid SSR issues with maplibre-gl
const MapView = dynamic(() => import("@/components/map/MapView"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full bg-gray-100 flex items-center justify-center text-gray-400">
      Loading map...
    </div>
  ),
});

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
  status: string;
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
  latitude: string;
  longitude: string;
  photos: Photo[];
}

interface Agent {
  id: string;
  name: string;
  slug: string;
  phone: string | null;
  logoUrl: string | null;
  brandColor: string | null;
}

export default function AgentMapPage() {
  const params = useParams();
  const [agent, setAgent] = useState<Agent | null>(null);
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  // Filters
  const [typeFilter, setTypeFilter] = useState<"all" | "rent" | "sale">("all");
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 0]);
  const [maxPrice, setMaxPrice] = useState(0);
  const [neighborhoodFilter, setNeighborhoodFilter] = useState("all");

  // Map state
  const mapRef = useRef<MapRef | null>(null);
  const [activeListingId, setActiveListingId] = useState<string | null>(null);
  const [popupListing, setPopupListing] = useState<Listing | null>(null);
  const [detailListing, setDetailListing] = useState<Listing | null>(null);
  const [mobileListOpen, setMobileListOpen] = useState(false);

  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    fetch(`/api/agents/${params.slug}`)
      .then((res) => {
        if (!res.ok) throw new Error("Not found");
        return res.json();
      })
      .then((data) => {
        setAgent(data.agent);
        setListings(data.listings);
        const max = Math.max(...data.listings.map((l: Listing) => l.price), 0);
        setMaxPrice(max);
        setPriceRange([0, max]);
        setLoading(false);
      })
      .catch(() => {
        setNotFound(true);
        setLoading(false);
      });
  }, [params.slug]);

  const neighborhoods = [
    ...new Set(listings.map((l) => l.neighborhood).filter(Boolean)),
  ] as string[];

  const filtered = listings.filter((l) => {
    if (typeFilter !== "all" && l.type !== typeFilter) return false;
    if (l.price < priceRange[0] || l.price > priceRange[1]) return false;
    if (neighborhoodFilter !== "all" && l.neighborhood !== neighborhoodFilter)
      return false;
    return true;
  });

  const flyToListing = useCallback(
    (listing: Listing) => {
      mapRef.current?.flyTo({
        center: [Number(listing.longitude), Number(listing.latitude)],
        zoom: 16,
        duration: 1000,
      });
    },
    []
  );

  function handleMarkerClick(id: string) {
    const listing = filtered.find((l) => l.id === id);
    if (!listing) return;
    setActiveListingId(id);
    setPopupListing(listing);
    // Scroll to card
    cardRefs.current[id]?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function handleCardClick(listing: Listing) {
    setActiveListingId(listing.id);
    setPopupListing(listing);
    flyToListing(listing);
    setMobileListOpen(false);
  }

  function handleViewDetails(id: string) {
    const listing = filtered.find((l) => l.id === id);
    if (listing) {
      setDetailListing(listing);
      setPopupListing(null);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-gray-500">
        Loading...
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="min-h-screen flex items-center justify-center text-gray-500">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Not Found</h1>
          <p>This agent page doesn&apos;t exist.</p>
        </div>
      </div>
    );
  }

  const brandColor = agent?.brandColor || "#3B82F6";

  return (
    <div className="h-screen flex flex-col">
      {/* Agent header */}
      <header
        className="flex items-center justify-between px-4 py-3 border-b border-gray-200 bg-white flex-shrink-0"
        style={{ borderBottomColor: brandColor }}
      >
        <div className="flex items-center gap-3">
          {agent?.logoUrl && (
            <img
              src={agent.logoUrl}
              alt={agent.name}
              className="w-8 h-8 rounded-full object-cover"
            />
          )}
          <div>
            <h1 className="font-bold text-gray-900">{agent?.name}</h1>
            <p className="text-xs text-gray-500">
              {filtered.length} {filtered.length === 1 ? "listing" : "listings"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {agent?.phone && (
            <a
              href={`tel:${agent.phone}`}
              className="text-sm px-3 py-1.5 border border-gray-200 rounded-lg hover:bg-gray-50"
            >
              Call
            </a>
          )}
          {agent?.phone && (
            <a
              href={`https://wa.me/${agent.phone.replace(/[^0-9]/g, "")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm px-3 py-1.5 rounded-lg text-white"
              style={{ backgroundColor: brandColor }}
            >
              WhatsApp
            </a>
          )}
        </div>
      </header>

      {/* Filters */}
      <div className="flex items-center gap-3 px-4 py-2 bg-white border-b border-gray-200 overflow-x-auto flex-shrink-0">
        <div className="flex rounded-lg border border-gray-200 overflow-hidden flex-shrink-0">
          {(["all", "rent", "sale"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTypeFilter(t)}
              className={`px-3 py-1.5 text-xs font-medium transition ${
                typeFilter === t
                  ? "text-white"
                  : "bg-white text-gray-600 hover:bg-gray-50"
              }`}
              style={typeFilter === t ? { backgroundColor: brandColor } : {}}
            >
              {t === "all" ? "All" : t === "rent" ? "Rent" : "Sale"}
            </button>
          ))}
        </div>

        {neighborhoods.length > 0 && (
          <select
            value={neighborhoodFilter}
            onChange={(e) => setNeighborhoodFilter(e.target.value)}
            className="px-2 py-1.5 text-xs border border-gray-200 rounded-lg bg-white flex-shrink-0"
          >
            <option value="all">All Areas</option>
            {neighborhoods.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Main content */}
      <div className="flex-1 flex relative overflow-hidden">
        {/* Map */}
        <div className="flex-1 relative">
          <MapView onMapRef={(ref) => (mapRef.current = ref)}>
            {filtered.map((listing) => (
              <ListingMarker
                key={listing.id}
                id={listing.id}
                latitude={Number(listing.latitude)}
                longitude={Number(listing.longitude)}
                price={listing.price}
                type={listing.type}
                isActive={activeListingId === listing.id}
                onClick={handleMarkerClick}
              />
            ))}
            {popupListing && (
              <ListingPopup
                listing={popupListing}
                onClose={() => {
                  setPopupListing(null);
                  setActiveListingId(null);
                }}
                onViewDetails={handleViewDetails}
              />
            )}
          </MapView>

          {/* Mobile toggle button */}
          <button
            onClick={() => setMobileListOpen(!mobileListOpen)}
            className="md:hidden absolute bottom-4 left-1/2 -translate-x-1/2 px-4 py-2 bg-white rounded-full shadow-lg text-sm font-medium text-gray-700 border border-gray-200"
          >
            {mobileListOpen ? "Show Map" : `View List (${filtered.length})`}
          </button>
        </div>

        {/* Desktop sidebar listing cards */}
        <div className="hidden md:block w-80 lg:w-96 border-l border-gray-200 bg-white overflow-y-auto">
          <div className="p-3 space-y-3">
            {filtered.length === 0 ? (
              <p className="text-center text-gray-500 py-8 text-sm">
                No listings match your filters
              </p>
            ) : (
              filtered.map((listing) => (
                <div
                  key={listing.id}
                  ref={(el) => { cardRefs.current[listing.id] = el; }}
                  onClick={() => handleCardClick(listing)}
                  className={`cursor-pointer rounded-xl border transition overflow-hidden ${
                    activeListingId === listing.id
                      ? "border-blue-400 shadow-md"
                      : "border-gray-200 hover:shadow-sm"
                  }`}
                >
                  {listing.photos[0] && (
                    <img
                      src={listing.photos[0].url}
                      alt={listing.title}
                      className="w-full h-36 object-cover"
                      loading="lazy"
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
                    <p className="text-sm text-gray-600 truncate">
                      {listing.address}
                    </p>
                    <div className="flex items-center gap-3 text-xs text-gray-500 mt-1">
                      {listing.rooms && <span>{listing.rooms} rooms</span>}
                      {listing.sizeSquareMeters && (
                        <span>{listing.sizeSquareMeters} m²</span>
                      )}
                      {listing.neighborhood && (
                        <span>{listing.neighborhood}</span>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Mobile bottom sheet */}
        {mobileListOpen && (
          <div className="md:hidden absolute inset-0 bg-white z-20 overflow-y-auto">
            <div className="p-4 space-y-3">
              <div className="flex justify-between items-center mb-2">
                <h2 className="font-bold text-gray-900">
                  {filtered.length} Listings
                </h2>
                <button
                  onClick={() => setMobileListOpen(false)}
                  className="text-gray-500"
                >
                  &times;
                </button>
              </div>
              {filtered.map((listing) => (
                <div
                  key={listing.id}
                  onClick={() => handleCardClick(listing)}
                  className="flex gap-3 p-3 border border-gray-200 rounded-xl cursor-pointer"
                >
                  {listing.photos[0] && (
                    <img
                      src={listing.photos[0].url}
                      alt={listing.title}
                      className="w-20 h-20 object-cover rounded-lg flex-shrink-0"
                      loading="lazy"
                    />
                  )}
                  <div className="min-w-0">
                    <span className="font-bold text-gray-900">
                      {formatPrice(listing.price, listing.type)}
                    </span>
                    <p className="text-sm text-gray-600 truncate">
                      {listing.address}
                    </p>
                    <div className="flex items-center gap-2 text-xs text-gray-500 mt-1">
                      {listing.rooms && <span>{listing.rooms} rooms</span>}
                      {listing.sizeSquareMeters && (
                        <span>{listing.sizeSquareMeters} m²</span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Detail panel */}
      {detailListing && (
        <ListingDetailPanel
          listing={detailListing}
          agentPhone={agent?.phone}
          brandColor={brandColor}
          onClose={() => setDetailListing(null)}
        />
      )}
    </div>
  );
}
