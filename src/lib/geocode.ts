interface GeocodeResult {
  latitude: number;
  longitude: number;
  placeName: string;
}

/**
 * Geocode an address using Nominatim (OpenStreetMap).
 * Free, no API key required. Rate limit: 1 req/sec.
 */
export async function geocodeAddress(
  address: string
): Promise<GeocodeResult | null> {
  const encoded = encodeURIComponent(address);
  const res = await fetch(
    `https://nominatim.openstreetmap.org/search?q=${encoded}&format=json&countrycodes=il&limit=1`,
    {
      headers: {
        "User-Agent": "TelAvio/1.0 (real-estate-app)",
      },
    }
  );

  if (!res.ok) return null;

  const data = await res.json();
  const result = data?.[0];
  if (!result) return null;

  return {
    latitude: parseFloat(result.lat),
    longitude: parseFloat(result.lon),
    placeName: result.display_name,
  };
}
