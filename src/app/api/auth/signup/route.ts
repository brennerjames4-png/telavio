import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import slugify from "slugify";
import { db } from "@/db";
import { agents } from "@/db/schema";
import { eq } from "drizzle-orm";

const signupSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { name, email, password } = signupSchema.parse(body);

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
