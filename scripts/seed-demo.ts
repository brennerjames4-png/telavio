/**
 * Idempotent seed script for the POC/demo.
 *
 * - Sets a known password on demo@telavio.app so we can log in during the
 *   walkthrough.
 * - Ensures one of the existing rent listings has complete utility-account
 *   info populated, so the Utility Transfer Hub has rich data to demo from
 *   the moment an agent creates a lease on it.
 *
 * Safe to re-run; each write uses upsert semantics.
 *
 * Usage: npx tsx scripts/seed-demo.ts
 */

import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "../src/db";
import { agents, listingUtilities, listings } from "../src/db/schema";

const DEMO_EMAIL = "demo@telavio.app";
const DEMO_PASSWORD = "demo1234";

async function main() {
  // 1. Demo agent — reset password to the known demo value.
  const [agent] = await db
    .select()
    .from(agents)
    .where(eq(agents.email, DEMO_EMAIL))
    .limit(1);
  if (!agent) {
    console.error(`No agent with email ${DEMO_EMAIL}; aborting`);
    process.exit(1);
  }
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  await db
    .update(agents)
    .set({ passwordHash })
    .where(eq(agents.email, DEMO_EMAIL));
  console.log(
    `✓ Demo agent password set:  ${DEMO_EMAIL} / ${DEMO_PASSWORD}  (slug: ${agent.slug})`
  );

  // 2. Pick the first rent listing owned by this agent and fill utility info.
  const rentListings = await db
    .select()
    .from(listings)
    .where(eq(listings.agentId, agent.id));
  const rentListing = rentListings.find((l) => l.type === "rent");
  if (!rentListing) {
    console.error("No rent listings owned by the demo agent");
    process.exit(1);
  }

  await db
    .insert(listingUtilities)
    .values({
      listingId: rentListing.id,
      municipalityHe: "תל אביב-יפו",
      currentPayerName: "יוסי כהן",
      currentPayerIdNumber: "234567891",
      currentPayerPhone: "050-1234567",
      currentPayerEmail: "landlord@example.com",
      electricityProvider: "iec",
      electricityAccountNumber: "IEC-84213-77",
      electricityMeterNumber: "MTR-0048321",
      waterCorporation: "מי אביבים",
      waterAccountNumber: "MAV-5510",
      waterMeterNumber: "WM-091122",
      gasProvider: "pazgas",
      gasAccountNumber: "PZ-77182",
      arnonaAccountNumber: "TLV-ARN-334491",
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: listingUtilities.listingId,
      set: {
        municipalityHe: "תל אביב-יפו",
        currentPayerName: "יוסי כהן",
        currentPayerIdNumber: "234567891",
        currentPayerPhone: "050-1234567",
        currentPayerEmail: "landlord@example.com",
        electricityProvider: "iec",
        electricityAccountNumber: "IEC-84213-77",
        electricityMeterNumber: "MTR-0048321",
        waterCorporation: "מי אביבים",
        waterAccountNumber: "MAV-5510",
        waterMeterNumber: "WM-091122",
        gasProvider: "pazgas",
        gasAccountNumber: "PZ-77182",
        arnonaAccountNumber: "TLV-ARN-334491",
        updatedAt: new Date(),
      },
    });
  console.log(
    `✓ Utility info seeded on listing: ${rentListing.title} (${rentListing.address})`
  );
  console.log(`  listing id: ${rentListing.id}`);

  console.log("\n→ Dev login:");
  console.log(`   http://localhost:3000/login`);
  console.log(`   email:    ${DEMO_EMAIL}`);
  console.log(`   password: ${DEMO_PASSWORD}`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
