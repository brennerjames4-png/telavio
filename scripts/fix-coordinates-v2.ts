import { neon } from "@neondatabase/serverless";

const sql = neon(process.env.DATABASE_URL as string);

// Hebrew address mappings for accurate geocoding + the correct English address
const addressFixes: Record<
  string,
  { hebrewQuery: string; englishAddress: string }
> = {
  "Sunny 3-Room Apartment in Florentin": {
    hebrewQuery: "רחוב פלורנטין 28, תל אביב",
    englishAddress: "Florentin 28, Tel Aviv",
  },
  "Modern Studio near Rothschild Blvd": {
    hebrewQuery: "רחוב בלפור 15, תל אביב",
    englishAddress: "Balfour 15, Tel Aviv",
  },
  "Spacious 4-Room in Neve Tzedek": {
    hebrewQuery: "רחוב שבזי 42, תל אביב",
    englishAddress: "Shabazi 42, Tel Aviv",
  },
  "2-Room with Sea View on HaYarkon": {
    hebrewQuery: "רחוב הירקון 120, תל אביב",
    englishAddress: "HaYarkon 120, Tel Aviv",
  },
  "Family 3.5-Room in Old North": {
    hebrewQuery: "רחוב בני דן 22, תל אביב",
    englishAddress: "Bnei Dan 22, Tel Aviv",
  },
  "Loft-Style 2-Room in Jaffa": {
    hebrewQuery: "רחוב יפת 78, יפו, תל אביב",
    englishAddress: "Yefet 78, Jaffa",
  },
  "New 3-Room near Sarona Market": {
    hebrewQuery: "רחוב קפלן 8, תל אביב",
    englishAddress: "Kaplan 8, Tel Aviv",
  },
  "Renovated 4-Room in Basel Area": {
    hebrewQuery: "רחוב בזל 30, תל אביב",
    englishAddress: "Basel 30, Tel Aviv",
  },
  "Penthouse with Rooftop in Kerem HaTeimanim": {
    hebrewQuery: "רחוב גאולה 12, תל אביב",
    englishAddress: "Ge'ula 12, Tel Aviv",
  },
  "Investment 2-Room in Shapira": {
    hebrewQuery: "רחוב אברבנאל 40, תל אביב",
    englishAddress: "Abarbanel 40, Tel Aviv",
  },
  "Luxury 5-Room in Neve Tzedek Tower": {
    hebrewQuery: "רחוב אילת 10, תל אביב",
    englishAddress: "Eilat 10, Tel Aviv",
  },
  "Garden Apartment in Ramat Aviv": {
    hebrewQuery: "רחוב אינשטיין 15, תל אביב",
    englishAddress: "Einstein 15, Tel Aviv",
  },
  "3-Room Fixer-Upper in Montefiore Quarter": {
    hebrewQuery: "רחוב מונטיפיורי 20, תל אביב",
    englishAddress: "Montefiore 20, Tel Aviv",
  },
  "New Construction in Park TLV": {
    hebrewQuery: "רחוב דוד אלעזר 2, תל אביב",
    englishAddress: "David Elazar 2, Tel Aviv",
  },
  "Charming 2.5-Room on Dizengoff": {
    hebrewQuery: "רחוב דיזנגוף 180, תל אביב",
    englishAddress: "Dizengoff 180, Tel Aviv",
  },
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

  for (const listing of listings) {
    const fix = addressFixes[listing.title];
    if (!fix) {
      console.log(`⚠ No mapping for: ${listing.title}`);
      continue;
    }

    console.log(`--- ${listing.title} ---`);
    console.log(`  Hebrew query: ${fix.hebrewQuery}`);

    const result = await geocode(fix.hebrewQuery);

    if (result) {
      console.log(`  Found: ${result.lat}, ${result.lng}`);
      console.log(`  Display: ${result.display}`);

      // Sanity check: make sure it's in Tel Aviv area (lat ~32.0-32.15, lng ~34.74-34.82)
      const lat = parseFloat(result.lat);
      const lng = parseFloat(result.lng);
      if (lat < 32.0 || lat > 32.15 || lng < 34.74 || lng > 34.83) {
        console.log(
          `  ⚠ WARNING: Coordinates seem outside Tel Aviv! Checking...`
        );
        // Still update if roughly in Israel
        if (lat < 29 || lat > 34 || lng < 34 || lng > 36) {
          console.log(`  ✗ Definitely wrong - skipping`);
          await sleep(1100);
          continue;
        }
      }

      await sql`UPDATE listings SET latitude = ${result.lat}, longitude = ${result.lng}, address = ${fix.englishAddress} WHERE id = ${listing.id}`;
      console.log(`  ✓ Updated coords + address`);
    } else {
      console.log(`  ✗ Not found with Hebrew either`);

      // Fallback: search just the street name
      const streetOnly = fix.hebrewQuery.replace(/\d+,/, ",");
      console.log(`  Trying street only: ${streetOnly}`);
      await sleep(1100);

      const result2 = await geocode(streetOnly);
      if (result2) {
        console.log(`  Found (street): ${result2.lat}, ${result2.lng}`);
        await sql`UPDATE listings SET latitude = ${result2.lat}, longitude = ${result2.lng}, address = ${fix.englishAddress} WHERE id = ${listing.id}`;
        console.log(`  ✓ Updated`);
      } else {
        console.log(`  ✗ Giving up on this one`);
      }
    }

    await sleep(1100);
  }

  console.log("\n\n=== Final coordinates ===\n");
  const updated =
    await sql`SELECT title, address, latitude, longitude FROM listings ORDER BY title`;
  for (const l of updated) {
    console.log(`${l.title}`);
    console.log(`  ${l.address} → (${l.latitude}, ${l.longitude})`);
  }
}

run().catch(console.error);
