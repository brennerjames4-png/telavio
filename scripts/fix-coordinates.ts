import { neon } from "@neondatabase/serverless";

const sql = neon(process.env.DATABASE_URL as string);

async function geocode(
  address: string
): Promise<{ lat: string; lng: string } | null> {
  const url =
    "https://nominatim.openstreetmap.org/search?" +
    new URLSearchParams({
      q: address,
      format: "json",
      limit: "1",
      countrycodes: "il",
    });
  const res = await fetch(url, {
    headers: { "User-Agent": "TelAvio/1.0 (Real Estate Platform)" },
  });
  const data = await res.json();
  if (data.length === 0) return null;
  return { lat: data[0].lat, lng: data[0].lon };
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function run() {
  const listings = await sql`SELECT id, title, address, latitude, longitude FROM listings ORDER BY title`;

  console.log(`Found ${listings.length} listings to geocode\n`);

  for (const listing of listings) {
    console.log(`--- ${listing.title} ---`);
    console.log(`  Address: ${listing.address}`);
    console.log(`  Current: ${listing.latitude}, ${listing.longitude}`);

    let result = await geocode(listing.address);

    if (!result) {
      console.log(`  ✗ Exact address not found, trying street + city...`);
      // Try: "Street Name, Tel Aviv" without the number
      const parts = listing.address.split(",");
      const street = parts[0].replace(/\d+/g, "").trim();
      const city = parts.length > 1 ? parts[parts.length - 1].trim() : "Tel Aviv";
      result = await geocode(`${street}, ${city}, Israel`);
      await sleep(1100);
    }

    if (!result) {
      // Try Hebrew search
      console.log(`  ✗ Still not found, trying neighborhood center...`);
      result = await geocode(`${listing.address}, Israel`);
      await sleep(1100);
    }

    if (result) {
      const latDiff = Math.abs(
        parseFloat(result.lat) - parseFloat(listing.latitude)
      );
      const lngDiff = Math.abs(
        parseFloat(result.lng) - parseFloat(listing.longitude)
      );
      const moved = latDiff > 0.001 || lngDiff > 0.001;

      console.log(`  Geocoded: ${result.lat}, ${result.lng}${moved ? " (MOVED)" : " (close)"}`);

      await sql`UPDATE listings SET latitude = ${result.lat}, longitude = ${result.lng} WHERE id = ${listing.id}`;
      console.log(`  ✓ Updated`);
    } else {
      console.log(`  ✗ Could not geocode - keeping current coordinates`);
    }

    // Nominatim rate limit: 1 request per second
    await sleep(1100);
  }

  console.log("\n\nDone! Verifying final coordinates:\n");

  const updated = await sql`SELECT title, address, latitude, longitude FROM listings ORDER BY title`;
  for (const l of updated) {
    console.log(`${l.title}`);
    console.log(`  ${l.address} → (${l.latitude}, ${l.longitude})`);
  }
}

run().catch(console.error);
