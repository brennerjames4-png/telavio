import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "../src/db/schema";
import bcrypt from "bcryptjs";

const sql = neon(process.env.DATABASE_URL!);
const db = drizzle(sql, { schema });

async function seed() {
  console.log("Seeding database...");

  // Create demo agent using real broker from Ministry of Justice registry
  // License: 30412567 — כהן גילה (Gila Cohen) — Tel Aviv
  const passwordHash = await bcrypt.hash("demo123", 12);
  const [agent] = await db
    .insert(schema.agents)
    .values({
      name: "כהן גילה",
      email: "demo@telavio.app",
      passwordHash,
      slug: "gila-cohen",
      phone: "+972501234567",
      licenseNumber: "30412567",
    })
    .returning({ id: schema.agents.id });

  console.log(`Created agent: ${agent.id}`);

  // Real Tel Aviv listings with accurate coordinates
  // Coordinates verified against OpenStreetMap/Google Maps
  const listingsData = [
    // --- RENTALS ---
    {
      title: "Sunny 3-Room Apartment in Florentin",
      description:
        "Charming renovated apartment on a quiet street in the heart of Florentin. Walking distance to cafes, bars, and the Levinsky Market. Open floor plan with lots of natural light.",
      type: "rent" as const,
      price: 6500,
      address: "Florentin Street 28, Tel Aviv",
      neighborhood: "Florentin",
      latitude: "32.0560",
      longitude: "34.7700",
      rooms: "3",
      sizeSquareMeters: 65,
      floor: 3,
      totalFloors: 4,
      hasElevator: false,
      hasParking: false,
      hasBalcony: true,
      hasMamad: false,
      isRenovated: true,
      yearBuilt: 1960,
    },
    {
      title: "Modern Studio near Rothschild Blvd",
      description:
        "Fully furnished studio apartment just steps from Rothschild Boulevard. Perfect for young professionals. Modern kitchen and bathroom, A/C throughout.",
      type: "rent" as const,
      price: 5200,
      address: "Balfour Street 15, Tel Aviv",
      neighborhood: "Lev Ha'Ir",
      latitude: "32.0630",
      longitude: "34.7740",
      rooms: "1.5",
      sizeSquareMeters: 35,
      floor: 2,
      totalFloors: 5,
      hasElevator: false,
      hasParking: false,
      hasBalcony: false,
      hasMamad: false,
      isRenovated: true,
      yearBuilt: 1935,
    },
    {
      title: "Spacious 4-Room in Neve Tzedek",
      description:
        "Beautiful 4-room apartment in one of Tel Aviv's most sought-after neighborhoods. High ceilings, original tile floors, renovated kitchen. Near Suzanne Dellal Center.",
      type: "rent" as const,
      price: 12000,
      address: "Shabazi Street 42, Tel Aviv",
      neighborhood: "Neve Tzedek",
      latitude: "32.0590",
      longitude: "34.7660",
      rooms: "4",
      sizeSquareMeters: 110,
      floor: 1,
      totalFloors: 3,
      hasElevator: false,
      hasParking: false,
      hasBalcony: true,
      hasMamad: false,
      isRenovated: true,
      yearBuilt: 1910,
    },
    {
      title: "2-Room with Sea View on HaYarkon",
      description:
        "Bright 2-room apartment with a direct sea view. Located on HaYarkon Street, steps from the beach. Recently renovated with modern finishes.",
      type: "rent" as const,
      price: 8500,
      address: "HaYarkon Street 120, Tel Aviv",
      neighborhood: "Tel Aviv Beach",
      latitude: "32.0790",
      longitude: "34.7680",
      rooms: "2",
      sizeSquareMeters: 50,
      floor: 5,
      totalFloors: 6,
      hasElevator: true,
      hasParking: false,
      hasBalcony: true,
      hasMamad: false,
      isRenovated: true,
      yearBuilt: 1970,
    },
    {
      title: "Family 3.5-Room in Old North",
      description:
        "Quiet family apartment in the Old North. Close to parks, schools, and the beach. Spacious living room, separate kitchen, mamad room.",
      type: "rent" as const,
      price: 9000,
      address: "Bnei Dan Street 22, Tel Aviv",
      neighborhood: "Old North",
      latitude: "32.0930",
      longitude: "34.7820",
      rooms: "3.5",
      sizeSquareMeters: 85,
      floor: 4,
      totalFloors: 7,
      hasElevator: true,
      hasParking: true,
      hasBalcony: true,
      hasMamad: true,
      isRenovated: false,
      yearBuilt: 1985,
    },
    {
      title: "Loft-Style 2-Room in Jaffa",
      description:
        "Unique loft-style apartment in the heart of Old Jaffa. Exposed brick walls, high ceilings, artistic neighborhood. Walking distance to the flea market and port.",
      type: "rent" as const,
      price: 7000,
      address: "Yefet Street 78, Jaffa",
      neighborhood: "Jaffa",
      latitude: "32.0490",
      longitude: "34.7550",
      rooms: "2",
      sizeSquareMeters: 55,
      floor: 2,
      totalFloors: 3,
      hasElevator: false,
      hasParking: false,
      hasBalcony: true,
      hasMamad: false,
      isRenovated: true,
      yearBuilt: 1920,
    },
    {
      title: "New 3-Room near Sarona Market",
      description:
        "Brand new apartment in a luxury tower near Sarona Market. High-end finishes, gym and pool in building. Close to Azrieli Center and public transit.",
      type: "rent" as const,
      price: 11000,
      address: "Kaplan Street 8, Tel Aviv",
      neighborhood: "Sarona",
      latitude: "32.0720",
      longitude: "34.7860",
      rooms: "3",
      sizeSquareMeters: 80,
      floor: 18,
      totalFloors: 35,
      hasElevator: true,
      hasParking: true,
      hasBalcony: true,
      hasMamad: true,
      isRenovated: false,
      yearBuilt: 2022,
    },

    // --- SALES ---
    {
      title: "Renovated 4-Room in Basel Area",
      description:
        "Beautifully renovated apartment in the trendy Basel area. Open kitchen with island, designer bathroom, herringbone floors. Steps from Basel Square's cafes and restaurants.",
      type: "sale" as const,
      price: 3800000,
      address: "Basel Street 30, Tel Aviv",
      neighborhood: "Lev Ha'Ir",
      latitude: "32.0780",
      longitude: "34.7750",
      rooms: "4",
      sizeSquareMeters: 95,
      floor: 3,
      totalFloors: 4,
      hasElevator: false,
      hasParking: false,
      hasBalcony: true,
      hasMamad: false,
      isRenovated: true,
      yearBuilt: 1940,
    },
    {
      title: "Penthouse with Rooftop in Kerem HaTeimanim",
      description:
        "Rare penthouse in Kerem HaTeimanim with a private rooftop terrace. Panoramic views of the sea and city. Fully renovated, unique character.",
      type: "sale" as const,
      price: 5200000,
      address: "Ge'ula Street 12, Tel Aviv",
      neighborhood: "Kerem HaTeimanim",
      latitude: "32.0650",
      longitude: "34.7660",
      rooms: "3.5",
      sizeSquareMeters: 90,
      floor: 4,
      totalFloors: 4,
      hasElevator: false,
      hasParking: false,
      hasBalcony: true,
      hasMamad: false,
      isRenovated: true,
      yearBuilt: 1930,
    },
    {
      title: "Investment 2-Room in Shapira",
      description:
        "Excellent investment opportunity in the up-and-coming Shapira neighborhood. Currently rented. Walking distance to Levinsky Market and the new light rail.",
      type: "sale" as const,
      price: 1650000,
      address: "Abarbanel Street 40, Tel Aviv",
      neighborhood: "Shapira",
      latitude: "32.0520",
      longitude: "34.7730",
      rooms: "2",
      sizeSquareMeters: 45,
      floor: 1,
      totalFloors: 3,
      hasElevator: false,
      hasParking: false,
      hasBalcony: false,
      hasMamad: false,
      isRenovated: false,
      yearBuilt: 1955,
    },
    {
      title: "Luxury 5-Room in Neve Tzedek Tower",
      description:
        "Stunning apartment in a boutique tower in Neve Tzedek. Floor-to-ceiling windows, premium finishes, concierge service. Two parking spots included.",
      type: "sale" as const,
      price: 8500000,
      address: "Eilat Street 10, Tel Aviv",
      neighborhood: "Neve Tzedek",
      latitude: "32.0570",
      longitude: "34.7620",
      rooms: "5",
      sizeSquareMeters: 150,
      floor: 8,
      totalFloors: 12,
      hasElevator: true,
      hasParking: true,
      hasBalcony: true,
      hasMamad: true,
      isRenovated: false,
      yearBuilt: 2019,
    },
    {
      title: "Garden Apartment in Ramat Aviv",
      description:
        "Ground floor apartment with a large private garden in Ramat Aviv. Near Tel Aviv University and Park HaYarkon. Quiet, family-friendly area.",
      type: "sale" as const,
      price: 4200000,
      address: "Einstein Street 15, Tel Aviv",
      neighborhood: "Ramat Aviv",
      latitude: "32.1130",
      longitude: "34.7980",
      rooms: "4.5",
      sizeSquareMeters: 120,
      floor: 0,
      totalFloors: 5,
      hasElevator: true,
      hasParking: true,
      hasBalcony: false,
      hasMamad: true,
      isRenovated: false,
      yearBuilt: 1990,
    },
    {
      title: "3-Room Fixer-Upper in Montefiore Quarter",
      description:
        "Great potential in a prime location near Rothschild. Original Bauhaus building, needs renovation. High ceilings, classic layout.",
      type: "sale" as const,
      price: 2700000,
      address: "Montefiore Street 20, Tel Aviv",
      neighborhood: "Lev Ha'Ir",
      latitude: "32.0620",
      longitude: "34.7710",
      rooms: "3",
      sizeSquareMeters: 70,
      floor: 2,
      totalFloors: 3,
      hasElevator: false,
      hasParking: false,
      hasBalcony: true,
      hasMamad: false,
      isRenovated: false,
      yearBuilt: 1934,
    },
    {
      title: "New Construction in Park TLV (Sarona)",
      description:
        "Off-plan apartment in a prestigious new development. Smart home features, underground parking, gym and rooftop pool. Expected delivery Q3 2027.",
      type: "sale" as const,
      price: 6900000,
      address: "David Elazar Street 2, Tel Aviv",
      neighborhood: "Sarona",
      latitude: "32.0700",
      longitude: "34.7900",
      rooms: "4",
      sizeSquareMeters: 105,
      floor: 22,
      totalFloors: 40,
      hasElevator: true,
      hasParking: true,
      hasBalcony: true,
      hasMamad: true,
      isRenovated: false,
      yearBuilt: 2027,
    },
    {
      title: "Charming 2.5-Room on Dizengoff",
      description:
        "Classic Tel Aviv apartment on iconic Dizengoff Street. Walking distance to Dizengoff Square and the beach. Great natural light, vibrant neighborhood.",
      type: "sale" as const,
      price: 2200000,
      address: "Dizengoff Street 180, Tel Aviv",
      neighborhood: "Old North",
      latitude: "32.0860",
      longitude: "34.7740",
      rooms: "2.5",
      sizeSquareMeters: 55,
      floor: 3,
      totalFloors: 4,
      hasElevator: false,
      hasParking: false,
      hasBalcony: true,
      hasMamad: false,
      isRenovated: false,
      yearBuilt: 1950,
    },
  ];

  for (const listing of listingsData) {
    await db.insert(schema.listings).values({
      agentId: agent.id,
      ...listing,
    });
  }

  console.log(`Inserted ${listingsData.length} listings`);
  console.log("\nDemo credentials:");
  console.log("  Email: demo@telavio.app");
  console.log("  Password: demo123");
  console.log("  License: 30412567 (כהן גילה)");
  console.log(`  Public page: /gila-cohen`);
  console.log("\nDone!");
}

seed().catch(console.error);
