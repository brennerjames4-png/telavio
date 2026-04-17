"use client";

import { useEffect, useState, useRef, useCallback, useMemo } from "react";
import { useParams } from "next/navigation";
import dynamic from "next/dynamic";
import type { MapRef } from "react-map-gl/maplibre";
import ListingMarker from "@/components/map/ListingMarker";
import ListingPopup from "@/components/map/ListingPopup";
import ListingDetailPanel from "@/components/map/ListingDetailPanel";
import FavoriteButton from "@/components/map/FavoriteButton";
import VerifiedBadge from "@/components/VerifiedBadge";
import { trackPageView, trackInteraction } from "@/lib/analytics";
import { formatPrice, formatRooms } from "@/lib/utils";

const MapView = dynamic(() => import("@/components/map/MapView"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full bg-gray-50 flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="w-7 h-7 border-2 border-gray-200 border-t-indigo-500 rounded-full animate-spin" />
        <span className="text-[11px] text-gray-400 tracking-widest uppercase">Loading</span>
      </div>
    </div>
  ),
});

const ACCENT = "#6366f1";

interface Photo { id: string; url: string; }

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
  licenseNumber: string | null;
  logoUrl: string | null;
}

export default function AgentMapPage() {
  const params = useParams();
  const [agent, setAgent] = useState<Agent | null>(null);
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  // Applied filters (what's actually active)
  const [typeFilter, setTypeFilter] = useState<"all" | "rent" | "sale">("all");
  const [neighborhoodFilter, setNeighborhoodFilter] = useState("all");
  const [roomsFilter, setRoomsFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"price-asc" | "price-desc" | "newest">("newest");

  // Draft filters (what user is editing in the flyout)
  const [draftType, setDraftType] = useState<"all" | "rent" | "sale">("all");
  const [draftNeighborhood, setDraftNeighborhood] = useState("all");
  const [draftRooms, setDraftRooms] = useState("all");

  // Filter panel open state
  const [filterOpen, setFilterOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const sortRef = useRef<HTMLDivElement | null>(null);

  const mapRef = useRef<MapRef | null>(null);
  const [activeListingId, setActiveListingId] = useState<string | null>(null);
  const [popupListing, setPopupListing] = useState<Listing | null>(null);
  const [detailListing, setDetailListing] = useState<Listing | null>(null);
  const [mobileView, setMobileView] = useState<"map" | "list">("map");

  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const sidebarRef = useRef<HTMLDivElement | null>(null);

  const sortOptions = [
    { key: "newest" as const, label: "Newest" },
    { key: "price-asc" as const, label: "Cheapest" },
    { key: "price-desc" as const, label: "Priciest" },
  ];
  const sortLabel = sortOptions.find((o) => o.key === sortBy)?.label || "Newest";

  // Close sort dropdown on outside click
  useEffect(() => {
    if (!sortOpen) return;
    function handleClick(e: MouseEvent) {
      if (sortRef.current && !sortRef.current.contains(e.target as Node)) {
        setSortOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [sortOpen]);

  useEffect(() => {
    fetch(`/api/agents/${params.slug}`)
      .then((res) => { if (!res.ok) throw new Error(); return res.json(); })
      .then((data) => { setAgent(data.agent); setListings(data.listings); setLoading(false); trackPageView(data.agent.id, "agent_map"); })
      .catch(() => { setNotFound(true); setLoading(false); });
  }, [params.slug]);

  const neighborhoods = useMemo(
    () => [...new Set(listings.map((l) => l.neighborhood).filter(Boolean))].sort() as string[],
    [listings]
  );

  const roomOptions = useMemo(() => {
    const r = listings.map((l) => (l.rooms ? parseFloat(l.rooms) : null)).filter((r): r is number => r !== null);
    return [...new Set(r)].sort((a, b) => a - b);
  }, [listings]);

  const filtered = useMemo(() => {
    let result = listings.filter((l) => {
      if (typeFilter !== "all" && l.type !== typeFilter) return false;
      if (neighborhoodFilter !== "all" && l.neighborhood !== neighborhoodFilter) return false;
      if (roomsFilter !== "all") { const r = l.rooms ? parseFloat(l.rooms) : null; if (r === null || r !== parseFloat(roomsFilter)) return false; }
      return true;
    });
    result.sort((a, b) => { if (sortBy === "price-asc") return a.price - b.price; if (sortBy === "price-desc") return b.price - a.price; return 0; });
    return result;
  }, [listings, typeFilter, neighborhoodFilter, roomsFilter, sortBy]);

  // Preview count for draft filters
  const draftFilteredCount = useMemo(() => {
    return listings.filter((l) => {
      if (draftType !== "all" && l.type !== draftType) return false;
      if (draftNeighborhood !== "all" && l.neighborhood !== draftNeighborhood) return false;
      if (draftRooms !== "all") { const r = l.rooms ? parseFloat(l.rooms) : null; if (r === null || r !== parseFloat(draftRooms)) return false; }
      return true;
    }).length;
  }, [listings, draftType, draftNeighborhood, draftRooms]);

  const rentCount = listings.filter((l) => l.type === "rent").length;
  const saleCount = listings.filter((l) => l.type === "sale").length;

  const flyToListing = useCallback((listing: Listing) => {
    mapRef.current?.flyTo({ center: [Number(listing.longitude), Number(listing.latitude)], zoom: 16, duration: 800 });
  }, []);

  function handleMarkerClick(id: string) {
    const listing = filtered.find((l) => l.id === id);
    if (!listing) return;
    setActiveListingId(id);
    setPopupListing(listing);
    cardRefs.current[id]?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function handleCardClick(listing: Listing) {
    setActiveListingId(listing.id);
    setPopupListing(listing);
    flyToListing(listing);
    if (mobileView === "list") setMobileView("map");
  }

  function handleViewDetails(id: string) {
    const listing = listings.find((l) => l.id === id);
    if (listing) { setDetailListing(listing); setPopupListing(null); }
  }

  const hasActiveFilters = typeFilter !== "all" || neighborhoodFilter !== "all" || roomsFilter !== "all";
  const activeFilterCount = [typeFilter !== "all", neighborhoodFilter !== "all", roomsFilter !== "all"].filter(Boolean).length;

  function clearFilters() { setTypeFilter("all"); setNeighborhoodFilter("all"); setRoomsFilter("all"); }

  function openFilterPanel() {
    // Sync drafts with current active filters
    setDraftType(typeFilter);
    setDraftNeighborhood(neighborhoodFilter);
    setDraftRooms(roomsFilter);
    setFilterOpen(true);
  }

  function applyFilters() {
    setTypeFilter(draftType);
    setNeighborhoodFilter(draftNeighborhood);
    setRoomsFilter(draftRooms);
    setFilterOpen(false);
  }

  function resetDraftFilters() {
    setDraftType("all");
    setDraftNeighborhood("all");
    setDraftRooms("all");
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="flex flex-col items-center gap-4">
          <div className="w-9 h-9 border-2 border-gray-200 border-t-indigo-500 rounded-full animate-spin" />
          <span className="text-[11px] text-gray-400 tracking-widest uppercase">Loading</span>
        </div>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center animate-fade-in">
          <div className="w-14 h-14 mx-auto mb-4 rounded-xl bg-white border border-gray-200 flex items-center justify-center shadow-sm">
            <svg className="w-7 h-7 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25" />
            </svg>
          </div>
          <h1 className="text-lg font-semibold text-gray-900 mb-1">Not Found</h1>
          <p className="text-sm text-gray-500">This agent page doesn&apos;t exist.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex overflow-hidden bg-white">

      {/* ━━━ SIDEBAR (desktop) — agent header + compact strip + cards ━━━ */}
      <div ref={sidebarRef} className="hidden md:flex md:flex-col w-[340px] lg:w-[380px] xl:w-[400px] border-r border-gray-200/80 bg-white flex-shrink-0 relative z-10">

        {/* Agent header */}
        <div className="px-4 py-3.5 border-b border-gray-100 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {agent?.logoUrl ? (
              <img src={agent.logoUrl} alt={agent.name} className="w-8 h-8 rounded-lg object-cover border border-gray-200 flex-shrink-0" />
            ) : (
              <div className="w-8 h-8 rounded-lg flex items-center justify-center text-[11px] font-bold flex-shrink-0"
                style={{ background: `${ACCENT}12`, color: ACCENT, border: `1px solid ${ACCENT}25` }}>
                {agent?.name?.charAt(0) || "A"}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="font-semibold text-gray-900 text-[13px] leading-tight truncate" style={{ letterSpacing: "-0.01em" }}>{agent?.name}</h1>
                <VerifiedBadge licenseNumber={agent?.licenseNumber || null} size="sm" />
              </div>
              <p className="text-[10px] text-gray-400 leading-tight">{listings.length} properties</p>
            </div>
          </div>
          <div className="flex items-center gap-1 flex-shrink-0">
            {agent?.phone && (
              <a href={`tel:${agent.phone}`} className="w-7 h-7 rounded-lg flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition" title="Call">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                </svg>
              </a>
            )}
            {agent?.phone && (
              <a href={`https://wa.me/${agent.phone.replace(/[^0-9]/g, "")}`} target="_blank" rel="noopener noreferrer"
                className="w-7 h-7 rounded-lg flex items-center justify-center text-green-500 hover:bg-green-50 transition" title="WhatsApp">
                <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z" />
                </svg>
              </a>
            )}
          </div>
        </div>

        {/* Compact filter strip — count + sort + filter toggle button */}
        <div className="px-4 py-2 flex items-center justify-between flex-shrink-0 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <span className="text-[12px] font-medium text-gray-500">
              {filtered.length} {filtered.length === 1 ? "property" : "properties"}
              {hasActiveFilters && <span className="text-gray-300"> of {listings.length}</span>}
            </span>
            {hasActiveFilters && (
              <button onClick={clearFilters}
                className="flex items-center gap-0.5 text-[10px] text-red-500 hover:text-red-600 transition font-medium">
                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
                Clear
              </button>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {/* Sort dropdown */}
            <div ref={sortRef} className="relative">
              <button
                onClick={() => setSortOpen(!sortOpen)}
                className="flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-gray-500 rounded-lg hover:bg-gray-50 transition"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 4h13M3 8h9m-9 4h6m4 0l4-4m0 0l4 4m-4-4v12" />
                </svg>
                {sortLabel}
                <svg className={`w-3 h-3 transition-transform ${sortOpen ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              {sortOpen && (
                <div className="absolute right-0 top-full mt-1 w-36 bg-white rounded-xl border border-gray-200 shadow-xl shadow-black/[0.08] py-1 z-50 animate-scale-in">
                  {sortOptions.map(({ key, label }) => (
                    <button
                      key={key}
                      onClick={() => { setSortBy(key); setSortOpen(false); }}
                      className={`w-full flex items-center justify-between px-3 py-2 text-[12px] font-medium transition ${
                        sortBy === key
                          ? "bg-gray-900 text-white"
                          : "text-gray-600 hover:bg-gray-50"
                      }`}
                    >
                      {label}
                      {sortBy === key && (
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="h-3.5 w-px bg-gray-200" />
            <button
              onClick={openFilterPanel}
              className={`relative flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-lg transition ${
                hasActiveFilters
                  ? "bg-indigo-50 text-indigo-600 border border-indigo-200"
                  : "text-gray-500"
              }`}
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
              </svg>
              Filters
              {activeFilterCount > 0 && (
                <span className="w-4 h-4 rounded-full text-[9px] font-bold text-white flex items-center justify-center bg-indigo-500">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Cards */}
        <div className="flex-1 overflow-y-auto sidebar-scroll">
          <div className="p-2.5 space-y-2">
            {filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center animate-fade-in">
                <div className="w-12 h-12 rounded-xl bg-gray-50 border border-gray-200 flex items-center justify-center mb-3">
                  <svg className="w-6 h-6 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
                  </svg>
                </div>
                <p className="text-sm font-medium text-gray-900 mb-1">No matches</p>
                <p className="text-xs text-gray-400 mb-4">Try different filters</p>
                <button onClick={clearFilters} className="text-[11px] px-4 py-1.5 rounded-lg font-medium transition bg-indigo-50 text-indigo-600 border border-indigo-200">
                  Reset filters
                </button>
              </div>
            ) : (
              filtered.map((listing) => {
                const isActive = activeListingId === listing.id;
                const accent = listing.type === "rent" ? "#10b981" : "#8b5cf6";
                const quickFeatures: string[] = [];
                if (listing.hasBalcony) quickFeatures.push("Balcony");
                if (listing.hasParking) quickFeatures.push("Parking");
                if (listing.hasElevator) quickFeatures.push("Elevator");

                return (
                  <div key={listing.id}
                    ref={(el) => { cardRefs.current[listing.id] = el; }}
                    onClick={() => handleCardClick(listing)}
                    className={`stagger-item cursor-pointer rounded-xl overflow-hidden group transition-all ${isActive ? "card-active-accent ring-2 ring-indigo-500 shadow-md" : "border border-gray-100 hover:border-gray-200 hover:shadow-sm"}`}
                    style={isActive ? { borderColor: "transparent" } as React.CSSProperties : {}}>

                    <div className="relative overflow-hidden">
                      {listing.photos[0] ? (
                        <img src={listing.photos[0].url} alt={listing.title}
                          className="w-full h-40 lg:h-44 object-cover card-img-zoom" loading="lazy" />
                      ) : (
                        <div className="w-full h-40 lg:h-44 bg-gray-50 flex items-center justify-center">
                          <svg className="w-10 h-10 text-gray-200" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                        </div>
                      )}
                      <div className="absolute inset-0 photo-gradient pointer-events-none" />
                      <span className="absolute top-2.5 left-2.5 text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-widest"
                        style={{ background: `${accent}20`, color: accent, border: `1px solid ${accent}30` }}>
                        {listing.type === "rent" ? "Rent" : "Sale"}
                      </span>
                      <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                        {listing.photos.length > 1 && (
                          <span className="text-[9px] font-medium px-1.5 py-0.5 rounded bg-black/30 backdrop-blur-sm text-white/80 flex items-center gap-1">
                            <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                            </svg>
                            {listing.photos.length}
                          </span>
                        )}
                        <FavoriteButton listingId={listing.id} agentId={agent?.id} size="sm" />
                      </div>
                      <div className="absolute bottom-2.5 left-2.5">
                        <span className="text-[15px] font-bold text-white drop-shadow-lg" style={{ letterSpacing: "-0.02em" }}>
                          {formatPrice(listing.price, listing.type)}
                        </span>
                      </div>
                    </div>

                    <div className="p-3">
                      <p className="text-[12px] font-medium text-gray-900 leading-snug mb-0.5 line-clamp-1">{listing.address}</p>
                      <div className="flex items-center text-[11px] text-gray-400">
                        {listing.rooms && <span>{formatRooms(listing.rooms)} rooms</span>}
                        {listing.rooms && listing.sizeSquareMeters && <span className="mx-1.5 text-gray-300">&middot;</span>}
                        {listing.sizeSquareMeters && <span>{listing.sizeSquareMeters}m²</span>}
                        {(listing.rooms || listing.sizeSquareMeters) && listing.neighborhood && <span className="mx-1.5 text-gray-300">&middot;</span>}
                        {listing.neighborhood && <span className="truncate">{listing.neighborhood}</span>}
                      </div>
                      {quickFeatures.length > 0 && (
                        <div className="flex items-center gap-1 mt-2">
                          {quickFeatures.map((f) => (
                            <span key={f} className="text-[9px] font-medium px-1.5 py-0.5 rounded text-gray-500 bg-gray-50 border border-gray-100">{f}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* ━━━ FILTER FLYOUT PANEL — slides out to the right of the sidebar ━━━ */}
      {filterOpen && (
        <>
          {/* Scrim over map area */}
          <div className="hidden md:block fixed inset-0 z-20 bg-black/5" onClick={() => setFilterOpen(false)} />

          {/* Panel that sits right of the sidebar */}
          <div className="hidden md:flex fixed z-30 top-0 bottom-0 left-[340px] lg:left-[380px] xl:left-[400px]">
            <div className="h-full w-[280px] bg-white/95 backdrop-blur-xl border-r border-gray-200/80 shadow-2xl shadow-black/[0.08] animate-filter-in flex flex-col">

              {/* Header */}
              <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between flex-shrink-0">
                <div className="flex items-center gap-2">
                  <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                  </svg>
                  <h2 className="text-[13px] font-semibold text-gray-900" style={{ letterSpacing: "-0.01em" }}>Filters</h2>
                </div>
                <button onClick={() => setFilterOpen(false)} className="w-7 h-7 rounded-lg flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Filter options */}
              <div className="flex-1 overflow-y-auto p-5 space-y-6">

                {/* Type */}
                <div>
                  <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-widest mb-2.5">Property Type</label>
                  <div className="space-y-1">
                    {([
                      { key: "all" as const, label: "All Properties", count: listings.length },
                      { key: "rent" as const, label: "For Rent", count: rentCount },
                      { key: "sale" as const, label: "For Sale", count: saleCount },
                    ]).map(({ key, label, count }) => (
                      <button key={key} onClick={() => setDraftType(key)}
                        className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-[12px] font-medium transition ${
                          draftType === key
                            ? "bg-gray-900 text-white"
                            : "text-gray-600 hover:bg-gray-50"
                        }`}>
                        <span>{label}</span>
                        <span className={draftType === key ? "text-gray-400" : "text-gray-300"}>{count}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Neighborhood */}
                {neighborhoods.length > 0 && (
                  <div>
                    <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-widest mb-2.5">Neighborhood</label>
                    <div className="space-y-1 max-h-48 overflow-y-auto sidebar-scroll">
                      <button onClick={() => setDraftNeighborhood("all")}
                        className={`w-full flex items-center px-3 py-2 rounded-xl text-[12px] font-medium transition ${
                          draftNeighborhood === "all"
                            ? "bg-gray-900 text-white"
                            : "text-gray-600 hover:bg-gray-50"
                        }`}>
                        All Areas
                      </button>
                      {neighborhoods.map((n) => {
                        const count = listings.filter(l => l.neighborhood === n).length;
                        return (
                          <button key={n} onClick={() => setDraftNeighborhood(n)}
                            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-[12px] font-medium transition ${
                              draftNeighborhood === n
                                ? "bg-gray-900 text-white"
                                : "text-gray-600 hover:bg-gray-50"
                            }`}>
                            <span>{n}</span>
                            <span className={draftNeighborhood === n ? "text-gray-400" : "text-gray-300"}>{count}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Rooms */}
                {roomOptions.length > 0 && (
                  <div>
                    <label className="block text-[10px] font-semibold text-gray-400 uppercase tracking-widest mb-2.5">Rooms</label>
                    <div className="flex flex-wrap gap-1.5">
                      <button onClick={() => setDraftRooms("all")}
                        className={`px-3.5 py-2 rounded-xl text-[12px] font-medium transition ${
                          draftRooms === "all"
                            ? "bg-gray-900 text-white"
                            : "text-gray-600 bg-gray-50 hover:bg-gray-100"
                        }`}>
                        Any
                      </button>
                      {roomOptions.map((r) => (
                        <button key={r} onClick={() => setDraftRooms(String(r))}
                          className={`px-3.5 py-2 rounded-xl text-[12px] font-medium transition ${
                            draftRooms === String(r)
                              ? "bg-gray-900 text-white"
                              : "text-gray-600 bg-gray-50 hover:bg-gray-100"
                          }`}>
                          {r % 1 === 0 ? r.toFixed(0) : r}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Footer with apply + reset */}
              <div className="px-5 py-4 border-t border-gray-100 flex-shrink-0 space-y-2">
                <button onClick={applyFilters}
                  className="w-full py-2.5 rounded-xl text-[13px] font-semibold text-white transition hover:opacity-90 bg-indigo-500">
                  Show {draftFilteredCount} {draftFilteredCount === 1 ? "Property" : "Properties"}
                </button>
                {(draftType !== "all" || draftNeighborhood !== "all" || draftRooms !== "all") && (
                  <button onClick={resetDraftFilters}
                    className="w-full py-2 rounded-xl text-[12px] font-medium text-gray-500 hover:text-gray-700 hover:bg-gray-50 transition">
                    Reset All Filters
                  </button>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {/* ━━━ MAP ━━━ */}
      <div className={`flex-1 relative ${mobileView === "list" ? "hidden md:block" : ""}`}>
        <MapView onMapRef={(ref) => (mapRef.current = ref)}>
          {filtered.map((listing) => (
            <ListingMarker key={listing.id} id={listing.id}
              latitude={Number(listing.latitude)} longitude={Number(listing.longitude)}
              price={listing.price} type={listing.type} isActive={activeListingId === listing.id}
              onClick={handleMarkerClick} />
          ))}
          {popupListing && (
            <ListingPopup listing={popupListing}
              onClose={() => { setPopupListing(null); setActiveListingId(null); }}
              onViewDetails={handleViewDetails} />
          )}
        </MapView>

        {/* Mobile: agent bar at top */}
        <div className="md:hidden absolute top-0 left-0 right-0 z-10 pointer-events-none">
          <div className="pointer-events-auto mx-3 mt-3 bg-white/90 backdrop-blur-xl rounded-xl shadow-lg shadow-black/[0.04] border border-gray-200/60 px-3 py-2 flex items-center justify-between animate-slide-up">
            <div className="flex items-center gap-2 min-w-0">
              {agent?.logoUrl ? (
                <img src={agent.logoUrl} alt={agent?.name || ""} className="w-7 h-7 rounded-lg object-cover border border-gray-200 flex-shrink-0" />
              ) : (
                <div className="w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-bold flex-shrink-0"
                  style={{ background: `${ACCENT}12`, color: ACCENT }}>
                  {agent?.name?.charAt(0) || "A"}
                </div>
              )}
              <div className="min-w-0">
                <h1 className="font-semibold text-gray-900 text-[12px] leading-tight truncate">{agent?.name}</h1>
                <p className="text-[9px] text-gray-400">{filtered.length} properties</p>
              </div>
            </div>
            <div className="flex items-center gap-1 flex-shrink-0">
              {agent?.phone && (
                <a href={`tel:${agent.phone}`} className="w-7 h-7 rounded-lg flex items-center justify-center text-gray-400 hover:text-gray-600 transition">
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                  </svg>
                </a>
              )}
              {agent?.phone && (
                <a href={`https://wa.me/${agent.phone.replace(/[^0-9]/g, "")}`} target="_blank" rel="noopener noreferrer"
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-green-500 hover:bg-green-50 transition">
                  <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z" />
                  </svg>
                </a>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ━━━ MOBILE LIST ━━━ */}
      {mobileView === "list" && (
        <div className="md:hidden absolute inset-0 bg-gray-50 z-20 overflow-y-auto mobile-sheet animate-slide-in-bottom">
          {/* Mobile list header */}
          <div className="sticky top-0 bg-white/90 backdrop-blur-xl border-b border-gray-100 px-4 py-3 flex items-center justify-between z-10">
            <span className="text-[13px] font-semibold text-gray-900">{filtered.length} Properties</span>
            <div className="relative">
              <button
                onClick={() => setSortOpen(!sortOpen)}
                className="flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-gray-500 rounded-lg hover:bg-gray-50 transition"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 4h13M3 8h9m-9 4h6m4 0l4-4m0 0l4 4m-4-4v12" />
                </svg>
                {sortLabel}
                <svg className={`w-3 h-3 transition-transform ${sortOpen ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              {sortOpen && (
                <div className="absolute right-0 top-full mt-1 w-36 bg-white rounded-xl border border-gray-200 shadow-xl shadow-black/[0.08] py-1 z-50 animate-scale-in">
                  {sortOptions.map(({ key, label }) => (
                    <button
                      key={key}
                      onClick={() => { setSortBy(key); setSortOpen(false); }}
                      className={`w-full flex items-center justify-between px-3 py-2 text-[12px] font-medium transition ${
                        sortBy === key
                          ? "bg-gray-900 text-white"
                          : "text-gray-600 hover:bg-gray-50"
                      }`}
                    >
                      {label}
                      {sortBy === key && (
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="px-3 pb-24 pt-2 space-y-2">
            {filtered.map((listing) => {
              const accent = listing.type === "rent" ? "#10b981" : "#8b5cf6";
              return (
                <div key={listing.id} onClick={() => handleCardClick(listing)}
                  className="flex gap-3 p-2.5 bg-white border border-gray-100 rounded-xl cursor-pointer active:scale-[0.98] transition-all shadow-sm stagger-item">
                  {listing.photos[0] ? (
                    <img src={listing.photos[0].url} alt={listing.title} className="w-24 h-24 object-cover rounded-lg flex-shrink-0" loading="lazy" />
                  ) : (
                    <div className="w-24 h-24 bg-gray-50 rounded-lg flex-shrink-0 flex items-center justify-center">
                      <svg className="w-6 h-6 text-gray-200" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </div>
                  )}
                  <div className="min-w-0 flex-1 py-0.5">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="font-bold text-gray-900 text-sm" style={{ letterSpacing: "-0.02em" }}>{formatPrice(listing.price, listing.type)}</span>
                      <span className="text-[8px] font-bold px-1.5 py-0.5 rounded uppercase tracking-widest"
                        style={{ background: `${accent}15`, color: accent }}>{listing.type}</span>
                    </div>
                    <p className="text-xs text-gray-600 truncate">{listing.address}</p>
                    <div className="flex items-center text-[11px] text-gray-400 mt-1">
                      {listing.rooms && <span>{formatRooms(listing.rooms)} rooms</span>}
                      {listing.rooms && listing.sizeSquareMeters && <span className="mx-1.5 text-gray-300">&middot;</span>}
                      {listing.sizeSquareMeters && <span>{listing.sizeSquareMeters}m²</span>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ━━━ MOBILE NAV ━━━ */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-30 pointer-events-none">
        <div className="flex justify-center pb-6 pt-2">
          <div className="pointer-events-auto bg-gray-900 rounded-full flex overflow-hidden shadow-2xl shadow-black/20 p-0.5">
            {([
              { key: "map" as const, label: "Map", icon: "M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" },
              { key: "list" as const, label: "List", icon: "M4 6h16M4 10h16M4 14h16M4 18h16" },
            ]).map(({ key, label, icon }) => (
              <button key={key} onClick={() => setMobileView(key)}
                className="flex items-center gap-1.5 px-5 py-2 text-[11px] font-medium rounded-full transition-all"
                style={mobileView === key
                  ? { background: "#fff", color: "#0f172a" }
                  : { color: "#64748b" }
                }>
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d={icon} />
                </svg>
                {label}
                {key === "list" && <span className="text-[10px] opacity-50">{filtered.length}</span>}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ━━━ DETAIL ━━━ */}
      {detailListing && (
        <ListingDetailPanel listing={detailListing} agentId={agent?.id} agentSlug={agent?.slug} agentPhone={agent?.phone} onClose={() => setDetailListing(null)} />
      )}
    </div>
  );
}
