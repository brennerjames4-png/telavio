/**
 * Generate Hebrew-first utility-transfer authorization PDFs.
 *
 * One generator, four utility variants (electricity / water / gas / arnona).
 * The output is a single A4 page the agent can print, have both the outgoing
 * and incoming payers sign, and submit to the provider. All Hebrew is drawn
 * right-aligned with Noto Sans Hebrew; English is drawn with pdf-lib's built-in
 * Helvetica.
 *
 * This is deliberately a plain authoritative letter rather than a scan-filled
 * provider form — each municipality and utility has its own template, and
 * reproducing them here would be a per-provider treadmill. A clean signed
 * authorization letter is accepted by every Israeli utility we know of and is
 * often what they ask for anyway when the printed form isn't handy.
 */

import fs from "node:fs";
import path from "node:path";
import {
  PDFDocument,
  PDFFont,
  PDFPage,
  StandardFonts,
  rgb,
} from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";

type UtilityType = "electricity" | "water" | "gas" | "arnona";

export interface UtilityPdfInput {
  utility: UtilityType;
  // Property
  propertyAddress: string;
  propertyNeighborhood?: string | null;
  propertyApartmentLabel?: string | null; // e.g. "קומה 3, דירה 7"
  municipalityHe?: string | null;

  // Outgoing (current) payer — usually the landlord or prior tenant
  outgoingName?: string | null;
  outgoingIdNumber?: string | null;
  outgoingPhone?: string | null;

  // Incoming payer(s) — the new tenants
  incomingTenants: {
    fullName: string;
    idNumber?: string | null;
    phone?: string | null;
    email?: string | null;
  }[];

  // Effective date of transfer (ISO YYYY-MM-DD)
  effectiveDate: string;

  // Utility-specific identifiers
  providerLabel?: string | null; // human-readable provider name in Hebrew
  accountNumber?: string | null;
  meterNumber?: string | null;
  handoverMeterReading?: string | null;

  // Tenant's drawn signature as a base64 PNG data URL (or raw base64).
  // When present, we stamp it above the incoming-payer signature line and
  // drop a "(digitally signed on …)" caption.
  incomingSignaturePng?: string | null;
  incomingSignedAt?: Date | null;

  // Landlord / outgoing payer signature, same shape. Both parties must sign
  // before most Israeli providers will process the authorization.
  outgoingSignaturePng?: string | null;
  outgoingSignedAt?: Date | null;

  // Agency branding footer
  agentName?: string | null;
  agentPhone?: string | null;
}

const A4_WIDTH = 595.28;
const A4_HEIGHT = 841.89;
const MARGIN = 48;

const UTILITY_LABELS_HE: Record<UtilityType, string> = {
  electricity: "חשמל",
  water: "מים",
  gas: "גז",
  arnona: "ארנונה",
};

const UTILITY_LABELS_EN: Record<UtilityType, string> = {
  electricity: "Electricity",
  water: "Water",
  gas: "Gas",
  arnona: "Arnona (Municipal Tax)",
};

// We cache the loaded font bytes at module scope so re-generating PDFs in the
// same server process doesn't re-read the TTFs from disk each time.
let cachedHebrewRegular: Uint8Array | null = null;
let cachedHebrewBold: Uint8Array | null = null;

function loadHebrewFonts() {
  if (!cachedHebrewRegular || !cachedHebrewBold) {
    const fontsDir = path.join(process.cwd(), "src/assets/fonts");
    // Heebo over Noto Sans Hebrew — pdf-lib's fontkit chokes on Noto's
    // OpenType shaping tables (infinite loops on font embedding). Heebo has
    // simpler tables, ships as ~44 KB, and covers the Hebrew range we need.
    cachedHebrewRegular = fs.readFileSync(
      path.join(fontsDir, "Heebo-Regular.ttf")
    );
    cachedHebrewBold = fs.readFileSync(
      path.join(fontsDir, "Heebo-Bold.ttf")
    );
  }
  return { regular: cachedHebrewRegular, bold: cachedHebrewBold };
}

/** Draw a right-aligned (RTL) line of Hebrew text at the given baseline y. */
function drawRtl(
  page: PDFPage,
  text: string,
  opts: {
    y: number;
    font: PDFFont;
    size: number;
    color?: ReturnType<typeof rgb>;
    rightX?: number; // defaults to right margin
  }
) {
  const rightX = opts.rightX ?? A4_WIDTH - MARGIN;
  const width = opts.font.widthOfTextAtSize(text, opts.size);
  page.drawText(text, {
    x: rightX - width,
    y: opts.y,
    size: opts.size,
    font: opts.font,
    color: opts.color ?? rgb(0.1, 0.1, 0.15),
  });
}

/** Draw a left-aligned line of Latin text. */
function drawLtr(
  page: PDFPage,
  text: string,
  opts: {
    x?: number;
    y: number;
    font: PDFFont;
    size: number;
    color?: ReturnType<typeof rgb>;
  }
) {
  page.drawText(text, {
    x: opts.x ?? MARGIN,
    y: opts.y,
    size: opts.size,
    font: opts.font,
    color: opts.color ?? rgb(0.1, 0.1, 0.15),
  });
}

/** Draw a horizontal rule across the page, respecting margins. */
function drawRule(page: PDFPage, y: number, color = rgb(0.82, 0.82, 0.86)) {
  page.drawLine({
    start: { x: MARGIN, y },
    end: { x: A4_WIDTH - MARGIN, y },
    thickness: 0.6,
    color,
  });
}

/**
 * Draws a signature slot: heading + horizontal line + either a date placeholder
 * or an embedded signature PNG with "digitally signed on X" caption.
 * Used for both the outgoing (landlord) and incoming (tenant) parties.
 */
async function drawSignatureSlot(opts: {
  pdf: PDFDocument;
  page: PDFPage;
  label: string;
  rightX: number;
  lineY: number;
  lineLen: number;
  labelY: number;
  captionY: number;
  font: PDFFont;
  fontBold: PDFFont;
  signaturePng: string | null;
  signedAt: Date | null;
}) {
  const {
    pdf,
    page,
    label,
    rightX,
    lineY,
    lineLen,
    labelY,
    captionY,
    font,
    fontBold,
    signaturePng,
    signedAt,
  } = opts;

  // Heading
  drawRtl(page, label, {
    y: labelY,
    font: fontBold,
    size: 10,
    rightX,
  });

  // Line under where the signature goes
  page.drawLine({
    start: { x: rightX - lineLen, y: lineY },
    end: { x: rightX, y: lineY },
    thickness: 0.7,
    color: rgb(0.35, 0.35, 0.45),
  });

  if (signaturePng) {
    try {
      const base64 = signaturePng.replace(/^data:image\/\w+;base64,/, "");
      const pngBytes = Buffer.from(base64, "base64");
      // Hard cap so a giant signature PNG can't blow up memory on the server.
      if (pngBytes.length > 2 * 1024 * 1024) {
        throw new Error("signature PNG too large");
      }
      // Validate the magic number. pdf-lib's PNG parser has been observed to
      // infinite-loop on malformed chunks, so we fail closed here before
      // anything pinned-CPU can happen.
      const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
      if (pngBytes.length < 8 || !PNG_MAGIC.every((b, i) => pngBytes[i] === b)) {
        throw new Error("signature PNG header invalid");
      }
      const png = await pdf.embedPng(pngBytes);
      const sigBoxH = 34;
      const scaled = png.scaleToFit(lineLen, sigBoxH);
      page.drawImage(png, {
        x: rightX - scaled.width,
        y: lineY + 4, // baseline just above the line
        width: scaled.width,
        height: scaled.height,
      });
      const caption = signedAt
        ? `נחתם דיגיטלית ב-${signedAt.toISOString().slice(0, 10)}`
        : "נחתם דיגיטלית";
      drawRtl(page, caption, {
        y: captionY,
        font,
        size: 8,
        color: rgb(0.35, 0.65, 0.45),
        rightX,
      });
      return;
    } catch {
      // Signature embed failure shouldn't crash the PDF — fall through to the
      // blank "תאריך:" label so the line is still signable on print.
    }
  }

  drawRtl(page, "תאריך:", {
    y: captionY,
    font,
    size: 9,
    color: rgb(0.5, 0.5, 0.6),
    rightX,
  });
}

/** Utility-specific body section. Returns the y after the last drawn line. */
function drawUtilityDetails(
  page: PDFPage,
  utility: UtilityType,
  input: UtilityPdfInput,
  he: PDFFont,
  heBold: PDFFont,
  startY: number
): number {
  let y = startY;
  const rowGap = 18;

  const row = (labelHe: string, value: string | null | undefined) => {
    drawRtl(page, labelHe, { y, font: heBold, size: 10 });
    drawRtl(page, value?.trim() || "—", {
      y,
      font: he,
      size: 11,
      rightX: A4_WIDTH - MARGIN - 150,
    });
    y -= rowGap;
  };

  switch (utility) {
    case "electricity":
      row("ספק חשמל:", input.providerLabel);
      row("מספר חוזה / חשבון:", input.accountNumber);
      row("מספר מונה:", input.meterNumber);
      row("קריאת מונה ביום המעבר:", input.handoverMeterReading);
      break;
    case "water":
      row("תאגיד מים:", input.providerLabel);
      row("מספר צרכן:", input.accountNumber);
      row("מספר מונה:", input.meterNumber);
      row("קריאת מונה ביום המעבר:", input.handoverMeterReading);
      break;
    case "gas":
      row("ספק גז:", input.providerLabel);
      row("מספר חשבון:", input.accountNumber);
      row("קריאת מונה ביום המעבר:", input.handoverMeterReading);
      break;
    case "arnona":
      row("רשות מקומית:", input.municipalityHe);
      row("מספר נכס / חוזה ארנונה:", input.accountNumber);
      break;
  }
  return y;
}

function drawPartyBlock(
  page: PDFPage,
  heading: string,
  lines: { labelHe: string; value: string | null | undefined }[],
  he: PDFFont,
  heBold: PDFFont,
  opts: { rightX: number; topY: number }
): number {
  let y = opts.topY;
  drawRtl(page, heading, {
    y,
    font: heBold,
    size: 12,
    color: rgb(0.2, 0.22, 0.35),
    rightX: opts.rightX,
  });
  y -= 18;
  for (const line of lines) {
    drawRtl(page, line.labelHe, {
      y,
      font: heBold,
      size: 10,
      rightX: opts.rightX,
    });
    drawRtl(page, line.value?.trim() || "—", {
      y,
      font: he,
      size: 11,
      rightX: opts.rightX - 100,
    });
    y -= 16;
  }
  return y;
}

export async function generateUtilityTransferPdf(
  input: UtilityPdfInput
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);

  const { regular, bold } = loadHebrewFonts();
  // Subsetting crashes / hangs on Noto Sans Hebrew due to its complex OpenType
  // shaping tables. The un-subset font is ~300KB and acceptable to ship full.
  const he = await pdf.embedFont(regular);
  const heBold = await pdf.embedFont(bold);
  const helv = await pdf.embedFont(StandardFonts.Helvetica);
  const helvBold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const page = pdf.addPage([A4_WIDTH, A4_HEIGHT]);

  // ── Header bar ────────────────────────────────────────────────────
  const headerY = A4_HEIGHT - MARGIN;
  drawLtr(page, "TelAvio", {
    y: headerY,
    font: helvBold,
    size: 14,
    color: rgb(0.09, 0.09, 0.13),
  });
  drawRtl(page, `בקשה להעברת חשבון ${UTILITY_LABELS_HE[input.utility]}`, {
    y: headerY,
    font: heBold,
    size: 16,
    color: rgb(0.09, 0.09, 0.13),
  });
  drawRule(page, headerY - 10);

  // ── Date + property line ──────────────────────────────────────────
  let y = headerY - 32;
  drawLtr(page, new Date().toISOString().slice(0, 10), {
    y,
    font: helv,
    size: 10,
    color: rgb(0.5, 0.5, 0.6),
  });
  drawRtl(
    page,
    `${UTILITY_LABELS_HE[input.utility]} — ${UTILITY_LABELS_EN[input.utility]}`,
    { y, font: he, size: 10, color: rgb(0.5, 0.5, 0.6) }
  );

  y -= 36;

  // ── Intro paragraph ───────────────────────────────────────────────
  drawRtl(
    page,
    "הריני לבקש להעביר את החשבון הרשום מטה על שמו/ה של הדייר/ה הנכנס/ת מתאריך תחילת השכירות המפורט להלן.",
    { y, font: he, size: 11 }
  );
  y -= 16;
  drawRtl(
    page,
    "בעלי החשבונות היוצא והנכנס חתומים מטה ומאשרים את ההעברה.",
    { y, font: he, size: 11 }
  );

  y -= 28;

  // ── Property block ────────────────────────────────────────────────
  drawRtl(page, "הנכס", {
    y,
    font: heBold,
    size: 12,
    color: rgb(0.2, 0.22, 0.35),
  });
  y -= 18;
  const addressParts = [
    input.propertyAddress,
    input.propertyNeighborhood,
    input.propertyApartmentLabel,
  ]
    .filter(Boolean)
    .join(" • ");
  drawRtl(page, addressParts, { y, font: he, size: 11 });
  if (input.municipalityHe) {
    y -= 16;
    drawRtl(page, `רשות מקומית: ${input.municipalityHe}`, {
      y,
      font: he,
      size: 10,
      color: rgb(0.45, 0.45, 0.55),
    });
  }

  y -= 30;
  drawRule(page, y);
  y -= 24;

  // ── Two-column party blocks ───────────────────────────────────────
  const halfRightX = A4_WIDTH - MARGIN;
  const halfLeftX = A4_WIDTH / 2 - 10;

  const outgoingEndY = drawPartyBlock(
    page,
    "בעל החשבון היוצא",
    [
      { labelHe: "שם:", value: input.outgoingName },
      { labelHe: "ת.ז.:", value: input.outgoingIdNumber },
      { labelHe: "טלפון:", value: input.outgoingPhone },
    ],
    he,
    heBold,
    { rightX: halfRightX, topY: y }
  );

  const primaryTenant = input.incomingTenants[0];
  const secondaryTenants = input.incomingTenants.slice(1);
  const incomingEndY = drawPartyBlock(
    page,
    "בעל החשבון הנכנס",
    [
      { labelHe: "שם:", value: primaryTenant?.fullName },
      { labelHe: "ת.ז.:", value: primaryTenant?.idNumber },
      { labelHe: "טלפון:", value: primaryTenant?.phone },
      { labelHe: "דוא״ל:", value: primaryTenant?.email },
    ],
    he,
    heBold,
    { rightX: halfLeftX, topY: y }
  );

  y = Math.min(outgoingEndY, incomingEndY) - 6;

  if (secondaryTenants.length > 0) {
    drawRtl(page, "דיירים נוספים:", {
      y,
      font: heBold,
      size: 10,
      rightX: halfLeftX,
    });
    y -= 14;
    for (const t of secondaryTenants) {
      const extras = [t.idNumber, t.phone].filter(Boolean).join(" • ");
      drawRtl(page, `${t.fullName}${extras ? " — " + extras : ""}`, {
        y,
        font: he,
        size: 10,
        rightX: halfLeftX,
      });
      y -= 14;
    }
  }

  y -= 18;
  drawRule(page, y);
  y -= 24;

  // ── Utility-specific details ──────────────────────────────────────
  drawRtl(page, "פרטי החשבון להעברה", {
    y,
    font: heBold,
    size: 12,
    color: rgb(0.2, 0.22, 0.35),
  });
  y -= 22;
  y = drawUtilityDetails(page, input.utility, input, he, heBold, y);

  y -= 10;
  drawRtl(page, "תאריך תחילת השכירות / יום ההעברה:", {
    y,
    font: heBold,
    size: 10,
  });
  drawRtl(page, input.effectiveDate, {
    y,
    font: he,
    size: 11,
    rightX: A4_WIDTH - MARGIN - 230,
  });

  y -= 32;
  drawRule(page, y);
  y -= 28;

  // ── Signature lines ───────────────────────────────────────────────
  const sigTop = y;
  const sigLineLen = 180;

  await drawSignatureSlot({
    pdf,
    page,
    label: "חתימת בעל החשבון היוצא",
    rightX: A4_WIDTH - MARGIN,
    lineY: sigTop - 6,
    lineLen: sigLineLen,
    labelY: sigTop,
    captionY: sigTop - 22,
    font: he,
    fontBold: heBold,
    signaturePng: input.outgoingSignaturePng ?? null,
    signedAt: input.outgoingSignedAt ?? null,
  });

  await drawSignatureSlot({
    pdf,
    page,
    label: "חתימת בעל החשבון הנכנס",
    rightX: halfLeftX,
    lineY: sigTop - 6,
    lineLen: sigLineLen,
    labelY: sigTop,
    captionY: sigTop - 22,
    font: he,
    fontBold: heBold,
    signaturePng: input.incomingSignaturePng ?? null,
    signedAt: input.incomingSignedAt ?? null,
  });

  // ── Footer ────────────────────────────────────────────────────────
  const footerY = MARGIN;
  drawLtr(page, "Generated by TelAvio — telavio.app", {
    y: footerY,
    font: helv,
    size: 8,
    color: rgb(0.55, 0.55, 0.65),
  });
  if (input.agentName) {
    const agentLine = input.agentPhone
      ? `${input.agentName} • ${input.agentPhone}`
      : input.agentName;
    drawRtl(page, agentLine, {
      y: footerY,
      font: he,
      size: 9,
      color: rgb(0.55, 0.55, 0.65),
    });
  }

  return pdf.save();
}
