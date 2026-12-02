import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  AUTH_SESSION_MAX_AGE_SECONDS,
  authSessionCookie,
} from "@/lib/auth-session";

const localAuthBaseUrl =
  process.env.NODE_ENV === "development"
    ? process.env.AUTH_URL?.replace(/\/$/, "")
    : undefined;

const googleConfigured = Boolean(
  process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET,
);

export const authProviderState = {
  googleConfigured,
} as const;

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: { strategy: "database", maxAge: AUTH_SESSION_MAX_AGE_SECONDS },
  cookies: { sessionToken: authSessionCookie },
  pages: { signIn: "/dang-nhap" },
  providers: googleConfigured
    ? [
        Google({
          clientId: process.env.AUTH_GOOGLE_ID,
          clientSecret: process.env.AUTH_GOOGLE_SECRET,
          profile(profile) {
            return {
              id: profile.sub,
              name: profile.name,
              email: profile.email?.trim().toLowerCase(),
              image: profile.picture,
              role: UserRole.USER,
            };
          },
          redirectProxyUrl: localAuthBaseUrl
            ? `${localAuthBaseUrl}/api/auth`
            : undefined,
        }),
      ]
    : [],
  callbacks: {
    redirect({ url, baseUrl }) {
      const canonicalBaseUrl = localAuthBaseUrl ?? baseUrl;

      if (url.startsWith("/")) {
        return new URL(url, canonicalBaseUrl).toString();
      }

      try {
        const redirectUrl = new URL(url);
        const detectedBaseUrl = new URL(baseUrl);
        const canonicalUrl = new URL(canonicalBaseUrl);

        if (
          redirectUrl.origin === detectedBaseUrl.origin ||
          redirectUrl.origin === canonicalUrl.origin
        ) {
          return new URL(
            `${redirectUrl.pathname}${redirectUrl.search}${redirectUrl.hash}`,
            canonicalUrl,
          ).toString();
        }
      } catch {
        return canonicalBaseUrl;
      }

      return canonicalBaseUrl;
    },
    session({ session, user }) {
      if (session.user) {
        session.user.id = user.id;
        session.user.role = user.role;
      }
      return session;
    },
  },
});
