import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import slugify from "slugify";
import { db } from "@/db";
import { agents } from "@/db/schema";
import { eq } from "drizzle-orm";
import { verifyBrokerLicense, namesMatch } from "@/lib/license";

const signupSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  licenseNumber: z.string().min(1, "License number is required"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { name, email, password, licenseNumber } = signupSchema.parse(body);

    // Verify broker license against government registry
    const licenseResult = await verifyBrokerLicense(licenseNumber);
    if (!licenseResult.valid) {
      return NextResponse.json(
        {
          error:
            "Invalid license number. Please enter a valid Israeli broker license (מספר רישיון תיווך).",
        },
        { status: 400 }
      );
    }

    // Verify name matches the government registry
    if (licenseResult.name && !namesMatch(name, licenseResult.name)) {
      return NextResponse.json(
        {
          error: `Name does not match the registered broker name for this license. The registry shows: "${licenseResult.name}"`,
        },
        { status: 400 }
      );
    }

    // Check if license already registered
    const [existingLicense] = await db
      .select({ id: agents.id })
      .from(agents)
      .where(eq(agents.licenseNumber, licenseNumber))
      .limit(1);

    if (existingLicense) {
      return NextResponse.json(
        { error: "This license number is already registered" },
        { status: 409 }
      );
    }

    // Check if email already exists
    const [existing] = await db
      .select({ id: agents.id })
      .from(agents)
      .where(eq(agents.email, email.toLowerCase()))
      .limit(1);

    if (existing) {
      return NextResponse.json(
        { error: "Email already registered" },
        { status: 409 }
      );
    }

    // Generate unique slug
    let slug = slugify(name, { lower: true, strict: true });
    // Fallback for Hebrew names: use email prefix or license number
    if (!slug) {
      slug = email.split("@")[0].replace(/[^a-z0-9-]/gi, "").toLowerCase() || `agent-${licenseNumber}`;
    }
    let slugExists = true;
    let suffix = 0;
    while (slugExists) {
      const candidateSlug = suffix === 0 ? slug : `${slug}-${suffix}`;
      const [found] = await db
        .select({ id: agents.id })
        .from(agents)
        .where(eq(agents.slug, candidateSlug))
        .limit(1);
      if (!found) {
        slug = candidateSlug;
        slugExists = false;
      } else {
        suffix++;
      }
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const [agent] = await db
      .insert(agents)
      .values({
        name,
        email: email.toLowerCase(),
        passwordHash,
        slug,
        licenseNumber,
      })
      .returning({ id: agents.id, slug: agents.slug });

    return NextResponse.json(
      { id: agent.id, slug: agent.slug },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0].message },
        { status: 400 }
      );
    }
    console.error("Signup error:", error);
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    );
  }
}
