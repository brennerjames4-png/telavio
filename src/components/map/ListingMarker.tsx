"use client";

import { Marker } from "react-map-gl/maplibre";
import { formatPrice } from "@/lib/utils";

interface ListingMarkerProps {
  id: string;
  latitude: number;
  longitude: number;
  price: number;
  type: "rent" | "sale";
  isActive?: boolean;
  onClick: (id: string) => void;
}

export default function ListingMarker({
  id,
  latitude,
  longitude,
  price,
  type,
  isActive,
  onClick,
}: ListingMarkerProps) {
  const accent = type === "rent" ? "#10b981" : "#8b5cf6";

  return (
    <Marker
      latitude={latitude}
      longitude={longitude}
      anchor="bottom"
      onClick={(e) => {
        e.originalEvent.stopPropagation();
        onClick(id);
      }}
    >
      <div
        className="cursor-pointer relative"
        style={{
          transform: isActive ? "scale(1.1)" : "scale(1)",
          transition: "all 0.2s cubic-bezier(0.22, 1, 0.36, 1)",
          zIndex: isActive ? 10 : 1,
        }}
      >
        {isActive && (
          <div
            className="absolute inset-0 rounded-full"
            style={{
              background: accent,
              animation: "pulseRing 1.5s cubic-bezier(0, 0, 0.2, 1) infinite",
            }}
          />
        )}
        <div
          className="relative px-2.5 py-1 rounded-full whitespace-nowrap"
          style={{
            background: isActive ? accent : "#0f172a",
            color: "#fff",
            fontSize: "11px",
            fontWeight: 700,
            letterSpacing: "-0.02em",
            border: isActive ? "2px solid #fff" : "none",
            boxShadow: isActive
              ? `0 4px 16px ${accent}50`
              : "0 2px 8px rgba(0,0,0,0.2)",
          }}
        >
          {formatPrice(price, type)}
        </div>
        <div className="flex justify-center -mt-px">
          <div
            style={{
              width: 0,
              height: 0,
              borderLeft: "5px solid transparent",
              borderRight: "5px solid transparent",
              borderTop: `5px solid ${isActive ? accent : "#0f172a"}`,
            }}
          />
        </div>
      </div>
    </Marker>
  );
}
