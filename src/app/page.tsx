import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getSessionUserId } from '@/lib/auth/session';
import { Splash } from './Splash';

/** Set by the splash once it has played; while it lasts, launches skip it. */
const SPLASH_COOKIE = 'k_splash';

export const dynamic = 'force-dynamic';

/**
 * Launch screen.
 *
 * Replaces the marketing landing page. kindly is installed to a home screen and
 * opened like an app, so the entry point behaves like one: black ground, the
 * mark draws itself, then it hands off — to the feed if you are signed in, to
 * sign-in if you are not.
 *
 * Where it hands off to is decided on the SERVER, so the client never briefly
 * shows the wrong destination and the check cannot be skipped by disabling
 * JavaScript.
 */
export default async function LaunchPage() {
  const userId = await getSessionUserId();
  const next = userId ? '/feed' : '/login';
  // Seen it recently: straight in, no animation and no extra client hop.
  if (cookies().get(SPLASH_COOKIE)) redirect(next);
  return <Splash next={next} cookie={SPLASH_COOKIE} />;
}
