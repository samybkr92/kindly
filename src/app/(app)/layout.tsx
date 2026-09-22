import { redirect } from 'next/navigation';
import { getSessionUserId } from '@/lib/auth/session';
import { getOwnProfile } from '@/lib/db/repositories/profiles';
import { totalUnread } from '@/lib/db/repositories/messages';
import { AppNav } from '@/components/AppNav';
import { VerifyBanner } from '@/components/VerifyBanner';
import { users } from '@/lib/db/collections';

export const dynamic = 'force-dynamic';

/**
 * Shell for every signed-in route.
 *
 * Re-checks the session server-side rather than trusting middleware: middleware
 * only reads a JWT and is a convenience redirect, not the security boundary.
 * Anyone signed in without a profile is pushed through onboarding first.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const userId = await getSessionUserId();

  // Signed-out visitors still reach the public routes in this group — explore,
  // profiles, boards, single posts. They get the bare page with no nav rather
  // than a redirect, because those pages are meant to be linkable to anyone.
  // Middleware gates the private routes; each page re-checks for itself.
  if (!userId) {
    return <div className="min-h-dvh">{children}</div>;
  }

  const profile = await getOwnProfile(userId);
  if (!profile) redirect('/onboarding');

  const unread = await totalUnread(userId);

  // Unverified accounts can use the app; they just get nagged.
  const userCol = await users();
  const account = await userCol.findOne(
    { _id: userId },
    { projection: { email: 1, emailVerified: 1 } }
  );
  const needsVerify = Boolean(account && !account.emailVerified);

  return (
    // Content comes FIRST in source order so the mobile bottom bar is actually
    // at the bottom — `sticky bottom-0` on a preceding sibling pins it to the
    // top of a short page instead. On sm+ the nav becomes the left rail again
    // via order-first.
    // bg-bg is essential, not decoration: this wrapper carries the viewer's
    // own theme, and without painting the ground here the <body> keeps the
    // root theme's colour and the page renders two-tone. data-app-theme marks
    // this as the viewer's own mode (not a profile shown in its owner's), and
    // globals.css lifts it to <html> so overscroll and scrollbars match too.
    <div
      data-theme={profile.themePreset}
      data-app-theme={profile.themePreset}
      className="flex min-h-dvh flex-col bg-bg text-ink sm:flex-row"
    >
      <div className="flex-1 sm:order-last">
        {needsVerify && account && <VerifyBanner email={account.email} />}
        {children}
      </div>
      <AppNav username={profile.username} unread={unread} />
    </div>
  );
}
