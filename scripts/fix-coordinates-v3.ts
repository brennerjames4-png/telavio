import { neon } from "@neondatabase/serverless";

const sql = neon(process.env.DATABASE_URL as string);

// Use "number street, city" format — works best with Nominatim for Israel
const geocodeQueries: Record<string, string> = {
  "Sunny 3-Room Apartment in Florentin": "28 Florentin, Tel Aviv-Yafo",
  "Modern Studio near Rothschild Blvd": "15 Balfour, Tel Aviv-Yafo",
  "Spacious 4-Room in Neve Tzedek": "42 Shabazi, Tel Aviv-Yafo",
  "2-Room with Sea View on HaYarkon": "120 HaYarkon, Tel Aviv-Yafo",
  "Family 3.5-Room in Old North": "22 Bnei Dan, Tel Aviv-Yafo",
  "Loft-Style 2-Room in Jaffa": "78 Yefet, Tel Aviv-Yafo",
  "New 3-Room near Sarona Market": "8 Kaplan, Tel Aviv-Yafo",
  "Renovated 4-Room in Basel Area": "30 Basel, Tel Aviv-Yafo",
  "Penthouse with Rooftop in Kerem HaTeimanim": "12 Ge'ula, Tel Aviv-Yafo",
  "Investment 2-Room in Shapira": "40 Abarbanel, Tel Aviv-Yafo",
  "Luxury 5-Room in Neve Tzedek Tower": "10 Eilat, Tel Aviv-Yafo",
  "Garden Apartment in Ramat Aviv": "15 Einstein, Tel Aviv-Yafo",
  "3-Room Fixer-Upper in Montefiore Quarter": "20 Montefiore, Tel Aviv-Yafo",
  "New Construction in Park TLV": "2 David Elazar, Tel Aviv-Yafo",
  "Charming 2.5-Room on Dizengoff": "180 Dizengoff, Tel Aviv-Yafo",
};

async function geocode(
  query: string
): Promise<{ lat: string; lng: string; display: string } | null> {
  const url =
    "https://nominatim.openstreetmap.org/search?" +
    new URLSearchParams({
      q: query,
      format: "json",
      limit: "1",
      countrycodes: "il",
    });
  const res = await fetch(url, {
    headers: { "User-Agent": "TelAvio/1.0 (Real Estate Platform)" },
  });
  const data = await res.json();
  if (data.length === 0) return null;
  return {
    lat: data[0].lat,
    lng: data[0].lon,
    display: data[0].display_name,
  };
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function run() {
  const listings =
    await sql`SELECT id, title, address, latitude, longitude FROM listings ORDER BY title`;

  console.log(`Fixing coordinates for ${listings.length} listings\n`);
  let updated = 0;
  let failed = 0;

  for (const listing of listings) {
    const query = geocodeQueries[listing.title];
    if (!query) {
      console.log(`⚠ No query for: ${listing.title}`);
      failed++;
      continue;
    }

    console.log(`${listing.title}`);
    console.log(`  Query: ${query}`);

    const result = await geocode(query);

    if (result) {
      const lat = parseFloat(result.lat);
      const lng = parseFloat(result.lng);

      // Sanity: must be in greater Tel Aviv area
      if (lat < 32.0 || lat > 32.15 || lng < 34.74 || lng > 34.82) {
        console.log(
          `  ⚠ Outside TLV bounds (${result.lat}, ${result.lng}) — ${result.display}`
        );
        console.log(`  Keeping original coordinates`);
        failed++;
      } else {
        console.log(`  ✓ ${result.lat}, ${result.lng}`);
        console.log(`    ${result.display}`);
        await sql`UPDATE listings SET latitude = ${result.lat}, longitude = ${result.lng} WHERE id = ${listing.id}`;
        updated++;
      }
    } else {
      console.log(`  ✗ Not found`);
      failed++;
    }

    await sleep(1200);
  }

  console.log(`\n\n=== Results: ${updated} updated, ${failed} kept original ===\n`);

  const final =
    await sql`SELECT title, address, latitude, longitude FROM listings ORDER BY title`;
  for (const l of final) {
    console.log(`${l.title}`);
    console.log(`  ${l.address} → (${l.latitude}, ${l.longitude})`);
  }
}

run().catch(console.error);
