/**
 * Sanity test for the PDF generator.
 * Produces one sample PDF per utility into /tmp so we can eyeball Hebrew
 * rendering and signature placement before users hit it.
 *
 * Run: npx tsx scripts/test-pdf.ts
 */

import fs from "node:fs";
import path from "node:path";
import { PNG } from "pngjs";
import { generateUtilityTransferPdf } from "../src/lib/utility-pdf";

/** Build a fake "signature" PNG: a scribbled diagonal line on white. */
function makeFakeSignaturePng(): string {
  const width = 240;
  const height = 90;
  const png = new PNG({ width, height, colorType: 6 });
  // Fill white
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (width * y + x) * 4;
      png.data[i] = 255;
      png.data[i + 1] = 255;
      png.data[i + 2] = 255;
      png.data[i + 3] = 255;
    }
  }
  // Draw a black diagonal "J. Brenner"-esque squiggle
  const stroke = (x: number, y: number) => {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const px = x + dx;
        const py = y + dy;
        if (px < 0 || px >= width || py < 0 || py >= height) continue;
        const i = (width * py + px) * 4;
        png.data[i] = 0;
        png.data[i + 1] = 0;
        png.data[i + 2] = 0;
      }
    }
  };
  for (let t = 0; t < width - 20; t++) {
    const x = 10 + t;
    const y = Math.floor(
      height / 2 + Math.sin(t * 0.07) * 20 + Math.sin(t * 0.2) * 8
    );
    stroke(x, y);
  }
  const buf = PNG.sync.write(png);
  return "data:image/png;base64," + buf.toString("base64");
}

async function main() {
  const utilities = ["electricity", "water", "gas", "arnona"] as const;
  const outDir = "/tmp/telavio-pdf-test";
  fs.mkdirSync(outDir, { recursive: true });

  const signaturePng = makeFakeSignaturePng();

  for (const utility of utilities) {
    const bytes = await generateUtilityTransferPdf({
      utility,
      propertyAddress: "רחוב אלנבי 72, תל אביב",
      propertyNeighborhood: "לב תל אביב",
      propertyApartmentLabel: "קומה 3, דירה 7",
      municipalityHe: "תל אביב-יפו",
      outgoingName: "יוסי כהן",
      outgoingIdNumber: "123456789",
      outgoingPhone: "050-1234567",
      incomingTenants: [
        {
          fullName: "שרה לוי",
          idNumber: "987654321",
          phone: "052-9876543",
          email: "sara@example.com",
        },
        {
          fullName: "דוד מזרחי",
          idNumber: "456789123",
          phone: "053-4567891",
          email: null,
        },
      ],
      effectiveDate: "2026-05-01",
      providerLabel: utility === "electricity" ? "חברת החשמל לישראל" : null,
      accountNumber: "ACC-" + utility.toUpperCase() + "-12345",
      meterNumber: utility === "arnona" ? null : "METER-67890",
      handoverMeterReading: utility === "arnona" ? null : "48321",
      incomingSignaturePng: signaturePng,
      incomingSignedAt: new Date(),
      outgoingSignaturePng: signaturePng,
      outgoingSignedAt: new Date(),
      agentName: "רונית מזרחי — TelAvio Realty",
      agentPhone: "054-1111111",
    });

    const outPath = path.join(outDir, `${utility}.pdf`);
    fs.writeFileSync(outPath, bytes);
    const sizeKB = (bytes.length / 1024).toFixed(1);
    // eslint-disable-next-line no-console
    console.log(`✓ ${utility} → ${outPath} (${sizeKB} KB)`);
  }
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error("PDF test failed:", err);
  process.exit(1);
});
