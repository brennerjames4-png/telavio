import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import * as schema from "../src/db/schema";
import { eq } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";

const sql = neon(process.env.DATABASE_URL!);
const db = drizzle(sql, { schema });

const s3 = new S3Client({
  region: process.env.B2_REGION!,
  endpoint: process.env.B2_ENDPOINT!,
  credentials: {
    accessKeyId: process.env.B2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.B2_SECRET_ACCESS_KEY!,
  },
  forcePathStyle: true,
});

// Free-to-use Unsplash photos of apartments/real estate
// Each listing gets 2-3 photos from different angles
const photoSets: Record<string, string[]> = {
  // RENTALS
  "Sunny 3-Room Apartment in Florentin": [
    "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800&q=80", // living room
    "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800&q=80", // kitchen
    "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800&q=80", // apartment interior
  ],
  "Modern Studio near Rothschild Blvd": [
    "https://images.unsplash.com/photo-1536376072261-38c75010e6c9?w=800&q=80", // modern studio
    "https://images.unsplash.com/photo-1493809842364-78817add7ffb?w=800&q=80", // minimalist room
  ],
  "Spacious 4-Room in Neve Tzedek": [
    "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800&q=80", // elegant home
    "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800&q=80", // house exterior
    "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=800&q=80", // interior design
  ],
  "2-Room with Sea View on HaYarkon": [
    "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=800&q=80", // seaside apt
    "https://images.unsplash.com/photo-1507089947368-19c1da9775ae?w=800&q=80", // ocean view
  ],
  "Family 3.5-Room in Old North": [
    "https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?w=800&q=80", // family room
    "https://images.unsplash.com/photo-1600573472550-8090b5e0745e?w=800&q=80", // bedroom
    "https://images.unsplash.com/photo-1600585154526-990dced4db0d?w=800&q=80", // bathroom
  ],
  "Loft-Style 2-Room in Jaffa": [
    "https://images.unsplash.com/photo-1600607687644-aac4c3eac7f4?w=800&q=80", // loft style
    "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=800&q=80", // exposed brick
  ],
  "New 3-Room near Sarona Market": [
    "https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde?w=800&q=80", // luxury apt
    "https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?w=800&q=80", // modern kitchen
    "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?w=800&q=80", // balcony view
  ],
  // SALES
  "Renovated 4-Room in Basel Area": [
    "https://images.unsplash.com/photo-1600585153490-76fb20a32601?w=800&q=80", // renovated
    "https://images.unsplash.com/photo-1560185893-a55cbc8c57e8?w=800&q=80", // living space
    "https://images.unsplash.com/photo-1600573472592-401b489a3cdc?w=800&q=80", // dining area
  ],
  "Penthouse with Rooftop in Kerem HaTeimanim": [
    "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800&q=80", // penthouse
    "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?w=800&q=80", // rooftop
  ],
  "Investment 2-Room in Shapira": [
    "https://images.unsplash.com/photo-1560185127-6ed189bf02f4?w=800&q=80", // basic apt
    "https://images.unsplash.com/photo-1572120360610-d971b9d7767c?w=800&q=80", // building exterior
  ],
  "Luxury 5-Room in Neve Tzedek Tower": [
    "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=800&q=80", // luxury interior
    "https://images.unsplash.com/photo-1600566752355-35792bedcfea?w=800&q=80", // modern living
    "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800&q=80", // exterior
  ],
  "Garden Apartment in Ramat Aviv": [
    "https://images.unsplash.com/photo-1600585154526-990dced4db0d?w=800&q=80", // garden view
    "https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?w=800&q=80", // green space
  ],
  "3-Room Fixer-Upper in Montefiore Quarter": [
    "https://images.unsplash.com/photo-1558618666-fcd25c85f82e?w=800&q=80", // fixer upper
    "https://images.unsplash.com/photo-1560185007-cde436f6a4d0?w=800&q=80", // old building
  ],
  "New Construction in Park TLV": [
    "https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde?w=800&q=80", // new build
    "https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?w=800&q=80", // modern apt
    "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?w=800&q=80", // balcony
  ],
  "Charming 2.5-Room on Dizengoff": [
    "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800&q=80", // charming apt
    "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800&q=80", // cozy interior
  ],
};

async function uploadToB2(
  imageBuffer: Buffer,
  agentId: string,
  listingId: string
): Promise<{ url: string; key: string }> {
  const key = `agents/${agentId}/listings/${listingId}/${uuidv4()}.jpg`;

  await s3.send(
    new PutObjectCommand({
      Bucket: process.env.B2_BUCKET_NAME!,
      Key: key,
      Body: imageBuffer,
      ContentType: "image/jpeg",
    })
  );

  const url = await getSignedUrl(
    s3,
    new GetObjectCommand({
      Bucket: process.env.B2_BUCKET_NAME!,
      Key: key,
    }),
    { expiresIn: 604800 }
  );

  return { url, key };
}

async function downloadImage(imageUrl: string): Promise<Buffer> {
  const response = await fetch(imageUrl, {
    headers: {
      "User-Agent": "TelAvio/1.0 (Real Estate Platform)",
    },
  });
  if (!response.ok) {
    throw new Error(`Failed to download: ${response.status} ${imageUrl}`);
  }
  const arrayBuffer = await response.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

async function seedPhotos() {
  console.log("Seeding photos...\n");

  // Get agent
  const [agent] = await db.select().from(schema.agents).limit(1);
  if (!agent) {
    console.error("No agent found. Run seed.ts first.");
    process.exit(1);
  }
  console.log(`Agent: ${agent.name} (${agent.id})\n`);

  // Get all listings
  const allListings = await db
    .select()
    .from(schema.listings)
    .where(eq(schema.listings.agentId, agent.id));

  console.log(`Found ${allListings.length} listings\n`);

  let totalUploaded = 0;

  for (const listing of allListings) {
    const urls = photoSets[listing.title];
    if (!urls) {
      console.log(`⚠ No photos mapped for: ${listing.title}`);
      continue;
    }

    console.log(`📸 ${listing.title} (${urls.length} photos)`);

    for (let i = 0; i < urls.length; i++) {
      const imageUrl = urls[i];
      try {
        // Download from Unsplash
        const buffer = await downloadImage(imageUrl);
        console.log(`  ↓ Downloaded ${(buffer.length / 1024).toFixed(0)}KB`);

        // Upload to B2
        const { url, key } = await uploadToB2(buffer, agent.id, listing.id);
        console.log(`  ↑ Uploaded to B2: ${key}`);

        // Insert photo record
        await db.insert(schema.photos).values({
          listingId: listing.id,
          url,
          key,
          sortOrder: i,
        });

        totalUploaded++;
      } catch (err) {
        console.error(`  ✗ Failed: ${(err as Error).message}`);
      }
    }
    console.log();
  }

  console.log(`\n✓ Done! Uploaded ${totalUploaded} photos total.`);
}

seedPhotos().catch(console.error);
