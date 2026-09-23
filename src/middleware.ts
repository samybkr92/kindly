import NextAuth from 'next-auth';
import { NextResponse } from 'next/server';
import { authConfig } from './auth.config';

/**
 * Route gating.
 *
 * This is a convenience redirect, NOT the security boundary — it only reads a
 * signed JWT and never touches the database. Every page and server action
 * re-checks authorisation against the data layer, because middleware can be
 * bypassed and because it cannot see blocks, ownership or admin status.
 */
const { auth } = NextAuth(authConfig);

// Kindly is public by default: profiles, posts, boards and explore are all
// readable signed-out, which is the point of an "authentic lifestyle profile"
// you can link someone to. Only the personal surfaces are gated.
const PUBLIC_PREFIXES = [
  '/login', '/signup', '/verify', '/forgot', '/reset', '/privacy', '/offline', '/api/auth',
  '/u/', '/p/', '/b/', '/explore',
  // Media must be public, or every image on a public profile, post or board
  // breaks for signed-out visitors. The route itself still gates message
  // attachments on conversation participation, so private media stays private.
  '/api/media',
];

// The one production address. Vercel also answers on
// kindly-<team>.vercel.app, the git-branch alias and every per-deployment URL,
// but the session cookie and AUTH_URL belong to this host: signing in anywhere
// else set the cookie on the wrong domain and bounced back to /login.
const CANONICAL_HOST = (() => {
  try {
    return process.env.AUTH_URL ? new URL(process.env.AUTH_URL).host : null;
  } catch {
    return null;
  }
})();

export default auth((req) => {
  const { pathname } = req.nextUrl;

  const host = req.headers.get('host');
  if (
    process.env.VERCEL_ENV === 'production' &&
    CANONICAL_HOST &&
    host &&
    host !== CANONICAL_HOST
  ) {
    const url = new URL(pathname + req.nextUrl.search, `https://${CANONICAL_HOST}`);
    return NextResponse.redirect(url, 308);
  }

  const signedIn = Boolean(req.auth?.user);

  const isPublic =
    pathname === '/' || PUBLIC_PREFIXES.some((p) => pathname.startsWith(p));

  if (!signedIn && !isPublic) {
    // An API route must answer with JSON. Redirecting it to an HTML login page
    // makes fetch() succeed with a 200 full of markup, which every client then
    // fails to parse — a confusing bug rather than a clear 401.
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
    }
    const url = new URL('/login', req.nextUrl);
    url.searchParams.set('next', pathname);
    return NextResponse.redirect(url);
  }

  // '/' is the launch screen, not a marketing page, so it is NOT redirected
  // away for signed-in users — it is what they should see when they open the
  // installed app. It routes onward itself once the animation finishes.
  if (signedIn && (pathname === '/login' || pathname === '/signup')) {
    return NextResponse.redirect(new URL('/feed', req.nextUrl));
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|icons/|manifest.webmanifest|sw.js).*)',
  ],
};
