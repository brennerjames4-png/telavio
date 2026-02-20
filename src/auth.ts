import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { db } from "@/db";
import { agents } from "@/db/schema";
import { eq } from "drizzle-orm";

export const { handlers, signIn, signOut, auth } = NextAuth({
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;

        const email = credentials.email as string;
        const password = credentials.password as string;

        const [agent] = await db
          .select()
          .from(agents)
          .where(eq(agents.email, email.toLowerCase()))
          .limit(1);

        if (!agent) return null;

        const isValid = await bcrypt.compare(password, agent.passwordHash);
        if (!isValid) return null;

        return {
          id: agent.id,
          email: agent.email,
          name: agent.name,
          slug: agent.slug,
        };
      },
    }),
  ],
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.slug = (user as { slug: string }).slug;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        (session.user as { slug: string }).slug = token.slug as string;
      }
      return session;
    },
  },
});
