"use client";

import { useRef, useCallback } from "react";
import Map, { NavigationControl } from "react-map-gl/maplibre";
import type { MapRef } from "react-map-gl/maplibre";
import "maplibre-gl/dist/maplibre-gl.css";

// Positron — clean, minimal, muted light map. No API key.
const MAP_STYLE = "https://tiles.openfreemap.org/styles/positron";

export type { MapRef };

export default function MapView({
  children,
  onMapRef,
  initialCenter = { lat: 32.0853, lng: 34.7818 },
  initialZoom = 13,
}: {
  children?: React.ReactNode;
  onMapRef?: (ref: MapRef) => void;
  initialCenter?: { lat: number; lng: number };
  initialZoom?: number;
}) {
  const mapRef = useRef<MapRef>(null);

  const handleLoad = useCallback(() => {
    if (mapRef.current && onMapRef) {
      onMapRef(mapRef.current);
    }
  }, [onMapRef]);

  return (
    <Map
      ref={mapRef}
      initialViewState={{
        latitude: initialCenter.lat,
        longitude: initialCenter.lng,
        zoom: initialZoom,
      }}
      style={{ width: "100%", height: "100%" }}
      mapStyle={MAP_STYLE}
      onLoad={handleLoad}
    >
      <NavigationControl position="bottom-right" showCompass={false} />
      {children}
    </Map>
  );
}
