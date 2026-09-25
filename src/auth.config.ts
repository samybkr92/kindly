import type { NextAuthConfig } from 'next-auth';

/**
 * Edge-safe Auth.js configuration.
 *
 * Middleware runs on the edge runtime, where bcryptjs and the Mongo driver
 * cannot load. This half holds only what middleware needs; the Credentials
 * provider and every database call live in src/auth.ts, which runs on Node.
 */
export const authConfig = {
  secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET ?? 'kindly-default-super-secret-key-32-chars',
  pages: {
    signIn: '/login',
  },
  session: {
    // Credentials sign-in requires JWT sessions; there is no database session
    // to look up on the edge.
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60,
  },
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        token.emailVerified = (user as { emailVerified?: Date | null }).emailVerified ?? null;
      }
      return token;
    },
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      return session;
    },
  },
  providers: [],
} satisfies NextAuthConfig;
