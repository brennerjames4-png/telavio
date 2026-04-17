"use client";

import { useState } from "react";
import { formatPrice, formatRooms, formatFloor } from "@/lib/utils";
import { trackInteraction } from "@/lib/analytics";
import FavoriteButton from "@/components/map/FavoriteButton";

interface Photo { id: string; url: string; }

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
  agentId,
  agentSlug,
  agentPhone,
  onClose,
}: {
  listing: Listing;
  agentId?: string;
  agentSlug?: string;
  agentPhone?: string | null;
  onClose: () => void;
}) {
  const [photoIndex, setPhotoIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  const photos = listing.photos || [];
  const accent = listing.type === "rent" ? "#10b981" : "#8b5cf6";

  const shareUrl = agentSlug
    ? `${typeof window !== "undefined" ? window.location.origin : ""}/${agentSlug}/${listing.id}`
    : "";

  const features = [
    listing.hasElevator && { label: "Elevator", icon: "M3 21h18M3 3h18M12 3v18" },
    listing.hasParking && { label: "Parking", icon: "M8 21V5a2 2 0 012-2h4a2 2 0 012 2v16" },
    listing.hasBalcony && { label: "Balcony", icon: "M3 12h18M5 12v7a1 1 0 001 1h12a1 1 0 001-1v-7M8 12V8a4 4 0 018 0v4" },
    listing.hasMamad && { label: "Safe Room", icon: "M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" },
    listing.isRenovated && { label: "Renovated", icon: "M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" },
  ].filter(Boolean) as { label: string; icon: string }[];

  const whatsappNumber = agentPhone?.replace(/[^0-9]/g, "");
  const whatsappLink = whatsappNumber
    ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(`Hi, I'm interested in the property at ${listing.address}`)}`
    : null;

  const stats = [
    listing.rooms ? { value: formatRooms(listing.rooms), label: "Rooms" } : null,
    listing.sizeSquareMeters ? { value: `${listing.sizeSquareMeters}`, label: "m²" } : null,
    listing.floor !== null ? { value: formatFloor(listing.floor, listing.totalFloors), label: "Floor" } : null,
    listing.yearBuilt ? { value: `${listing.yearBuilt}`, label: "Built" } : null,
  ].filter(Boolean) as { value: string | null; label: string }[];

  return (
    <>
      <div className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 animate-fade-in" onClick={onClose} />
      <div className="fixed inset-y-0 right-0 w-full sm:w-[420px] bg-white z-50 overflow-y-auto detail-scroll animate-slide-right shadow-2xl">
        {/* Close + Favorite */}
        <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
          <FavoriteButton listingId={listing.id} agentId={agentId} size="md" />
          <button onClick={onClose}
            className="w-9 h-9 rounded-full bg-black/30 backdrop-blur-md flex items-center justify-center text-white hover:bg-black/50 transition shadow-lg">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Photos */}
        {photos.length > 0 ? (
          <div className="relative">
            <img src={photos[photoIndex].url} alt={listing.title} className="w-full h-72 sm:h-80 object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/20 pointer-events-none" />
            {photos.length > 1 && (
              <>
                <span className="absolute top-4 left-4 text-[10px] font-medium px-2 py-0.5 rounded-full bg-black/30 backdrop-blur-md text-white">
                  {photoIndex + 1} / {photos.length}
                </span>
                <div className="absolute bottom-4 left-0 right-0 flex justify-center gap-1.5">
                  {photos.map((_, i) => (
                    <button key={i} onClick={() => setPhotoIndex(i)}
                      className={`rounded-full transition-all ${i === photoIndex ? "w-5 h-1.5 bg-white" : "w-1.5 h-1.5 bg-white/40 hover:bg-white/60"}`} />
                  ))}
                </div>
                <button onClick={() => setPhotoIndex((i) => (i > 0 ? i - 1 : photos.length - 1))}
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/20 backdrop-blur-md flex items-center justify-center text-white hover:bg-black/40 transition">
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
                </button>
                <button onClick={() => setPhotoIndex((i) => (i < photos.length - 1 ? i + 1 : 0))}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/20 backdrop-blur-md flex items-center justify-center text-white hover:bg-black/40 transition">
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
                </button>
              </>
            )}
            <div className="absolute bottom-5 left-5 flex items-center gap-2.5">
              <span className="text-2xl font-bold text-white drop-shadow-lg" style={{ letterSpacing: "-0.03em" }}>{formatPrice(listing.price, listing.type)}</span>
              <span className="text-[9px] font-bold px-2 py-0.5 rounded uppercase tracking-widest"
                style={{ background: `${accent}25`, color: "#fff", border: `1px solid ${accent}40` }}>
                {listing.type === "rent" ? "Rent" : "Sale"}
              </span>
            </div>
          </div>
        ) : (
          <div className="w-full h-56 bg-gray-50 flex items-center justify-center">
            <svg className="w-12 h-12 text-gray-200" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
        )}

        <div className="p-5 space-y-5 animate-slide-up">
          <div>
            <h2 className="text-lg font-semibold text-gray-900 mb-1" style={{ letterSpacing: "-0.02em" }}>{listing.title}</h2>
            <div className="flex items-center gap-1.5 text-sm text-gray-500">
              <svg className="w-3.5 h-3.5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <span>{listing.address}</span>
              {listing.neighborhood && (<><span className="text-gray-300">&middot;</span><span className="text-gray-400">{listing.neighborhood}</span></>)}
            </div>
          </div>

          {stats.length > 0 && (
            <div className={`grid gap-2 ${stats.length <= 2 ? "grid-cols-2" : stats.length === 3 ? "grid-cols-3" : "grid-cols-4"}`}>
              {stats.map((s) => (
                <div key={s.label} className="text-center p-3 rounded-xl bg-gray-50 border border-gray-100">
                  <div className="text-lg font-bold text-gray-900" style={{ letterSpacing: "-0.02em" }}>{s.value}</div>
                  <div className="text-[10px] text-gray-400 uppercase tracking-widest font-medium mt-0.5">{s.label}</div>
                </div>
              ))}
            </div>
          )}

          {listing.description && (
            <div>
              <h3 className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest mb-2">About</h3>
              <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-wrap" dir="auto">{listing.description}</p>
            </div>
          )}

          {features.length > 0 && (
            <div>
              <h3 className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest mb-3">Amenities</h3>
              <div className="grid grid-cols-2 gap-2">
                {features.map((f) => (
                  <div key={f.label} className="flex items-center gap-2.5 p-2.5 rounded-xl bg-gray-50 border border-gray-100">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: `${accent}10` }}>
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke={accent} strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d={f.icon} />
                      </svg>
                    </div>
                    <span className="text-[13px] text-gray-700 font-medium">{f.label}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Share link */}
          {shareUrl && (
            <div className="flex gap-2">
              <button
                onClick={() => {
                  if (agentId) trackInteraction(agentId, "share", listing.id);
                  const url = `https://wa.me/?text=${encodeURIComponent(`${listing.address} — ${formatPrice(listing.price, listing.type)}\n${shareUrl}`)}`;
                  window.open(url, "_blank");
                }}
                className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-[12px] font-medium text-gray-600 border border-gray-200 hover:bg-gray-50 transition"
              >
                <svg className="w-3.5 h-3.5 text-green-500" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z" />
                </svg>
                Share
              </button>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(shareUrl).then(() => {
                    setCopied(true);
                    if (agentId) trackInteraction(agentId, "share", listing.id);
                    setTimeout(() => setCopied(false), 2000);
                  });
                }}
                className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-[12px] font-medium text-gray-600 border border-gray-200 hover:bg-gray-50 transition"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
                </svg>
                {copied ? "Copied!" : "Copy Link"}
              </button>
            </div>
          )}

          <div className="pt-4 space-y-2.5 border-t border-gray-100">
            {agentPhone && (
              <a href={`tel:${agentPhone}`}
                onClick={() => { if (agentId) trackInteraction(agentId, "phone_click", listing.id); }}
                className="flex items-center justify-center gap-2 w-full py-3 rounded-xl text-gray-700 font-medium hover:bg-gray-50 transition text-sm border border-gray-200">
                <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                </svg>
                Call Agent
              </a>
            )}
            {whatsappLink && (
              <a href={whatsappLink} target="_blank" rel="noopener noreferrer"
                onClick={() => { if (agentId) trackInteraction(agentId, "whatsapp_click", listing.id); }}
                className="flex items-center justify-center gap-2 w-full py-3 rounded-xl text-white font-medium transition text-sm hover:opacity-90" style={{ background: "#25D366" }}>
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z" />
                </svg>
                WhatsApp
              </a>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
