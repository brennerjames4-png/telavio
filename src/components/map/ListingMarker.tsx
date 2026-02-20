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
  const color = type === "rent" ? "#16a34a" : "#2563eb";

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
      <div className="cursor-pointer group" style={{ transform: isActive ? "scale(1.15)" : "scale(1)", transition: "transform 0.2s" }}>
        <div
          className="px-2 py-1 rounded-full text-white text-xs font-bold whitespace-nowrap shadow-lg"
          style={{
            backgroundColor: color,
            border: isActive ? "2px solid white" : "none",
            boxShadow: isActive
              ? `0 0 0 2px ${color}, 0 2px 8px rgba(0,0,0,0.3)`
              : "0 2px 6px rgba(0,0,0,0.2)",
          }}
        >
          {formatPrice(price, type)}
        </div>
        <div
          className="w-0 h-0 mx-auto"
          style={{
            borderLeft: "6px solid transparent",
            borderRight: "6px solid transparent",
            borderTop: `6px solid ${color}`,
          }}
        />
      </div>
    </Marker>
  );
}
