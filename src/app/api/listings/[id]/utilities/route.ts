import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/db";
import { listingUtilities, listings } from "@/db/schema";

const ELECTRICITY_PROVIDERS = [
  "iec",
  "electra_power",
  "cellcom_energy",
  "pazgas_energy",
  "hot_energy",
  "amisragas_energy",
  "bezeq_energy",
  "partner_energy",
  "other",
] as const;

const GAS_PROVIDERS = [
  "pazgas",
  "amisragas",
  "supergas",
  "dorgas",
  "other",
] as const;

const nullableStr = z
  .string()
  .nullable()
  .optional()
  .transform((v) => (v === "" ? null : v));

const utilitiesSchema = z.object({
  municipalityHe: nullableStr,
  currentPayerName: nullableStr,
  currentPayerIdNumber: z
    .string()
    .regex(/^\d{9}$/)
    .nullable()
    .optional()
    .or(z.literal("").transform(() => null)),
  currentPayerPhone: nullableStr,
  currentPayerEmail: z
    .string()
    .email()
    .nullable()
    .optional()
    .or(z.literal("").transform(() => null)),
  electricityProvider: z.enum(ELECTRICITY_PROVIDERS).nullable().optional(),
  electricityAccountNumber: nullableStr,
  electricityMeterNumber: nullableStr,
  waterCorporation: nullableStr,
  waterAccountNumber: nullableStr,
  waterMeterNumber: nullableStr,
  gasProvider: z.enum(GAS_PROVIDERS).nullable().optional(),
  gasAccountNumber: nullableStr,
  arnonaAccountNumber: nullableStr,
});

async function assertOwnership(listingId: string, agentId: string) {
  const [row] = await db
    .select({ id: listings.id })
    .from(listings)
    .where(and(eq(listings.id, listingId), eq(listings.agentId, agentId)))
    .limit(1);
  return !!row;
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  if (!(await assertOwnership(id, session.user.id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const [row] = await db
    .select()
    .from(listingUtilities)
    .where(eq(listingUtilities.listingId, id))
    .limit(1);

  return NextResponse.json(row ?? { listingId: id });
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  if (!(await assertOwnership(id, session.user.id))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = utilitiesSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const data = parsed.data;

  // Upsert: insert on first save, update on subsequent saves.
  await db
    .insert(listingUtilities)
    .values({ listingId: id, ...data, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: listingUtilities.listingId,
      set: { ...data, updatedAt: new Date() },
    });

  return NextResponse.json({ ok: true });
}
