import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { I18nProvider } from '@/lib/i18n/client';
import { LOCALE_COOKIE, asLocale } from '@/lib/i18n';
import { getLocale as getAccountLocale } from '@/lib/db/repositories/settings';
import { getSessionUserId } from '@/lib/auth/session';
import { getOwnProfile } from '@/lib/db/repositories/profiles';
import { totalUnread } from '@/lib/db/repositories/messages';
import { hasUnseenActivity } from '@/lib/db/repositories/activity';
import { AppNav } from '@/components/AppNav';
import { CallProvider } from '@/components/call/CallProvider';
import { Shortcuts } from '@/components/Shortcuts';
import { VerifyBanner } from '@/components/VerifyBanner';
import { users } from '@/lib/db/collections';
import { emailConfigured } from '@/lib/auth/mailer';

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
  const cookieLocale = cookies().get(LOCALE_COOKIE)?.value;
  if (!userId) {
    return (
      <div className="min-h-lvh">
        <I18nProvider locale={asLocale(cookieLocale)}>{children}</I18nProvider>
      </div>
    );
  }
  // A new device has no language cookie yet: take it from the account (the
  // provider then writes the cookie, so this lookup happens once).
  const locale = cookieLocale ? asLocale(cookieLocale) : await getAccountLocale(userId);

  const profile = await getOwnProfile(userId);
  if (!profile) redirect('/onboarding');

  const [unread, unseenActivity] = await Promise.all([totalUnread(userId), hasUnseenActivity(userId)]);

  // Unverified accounts can use the app; they just get nagged.
  const userCol = await users();
  const account = await userCol.findOne(
    { _id: userId },
    { projection: { email: 1, emailVerified: 1 } }
  );
  // Only nag when a confirmation email can actually be sent.
  const needsVerify = emailConfigured() && Boolean(account && !account.emailVerified);

  return (
    // bg-bg is essential, not decoration: this wrapper carries the viewer's
    // own theme, and without painting the ground here the <body> keeps the
    // root theme's colour and the page renders two-tone. data-app-theme marks
    // this as the viewer's own mode (not a profile shown in its owner's), and
    // globals.css lifts it to <html> so overscroll and scrollbars match too.
    //
    // One column at every width. Navigation floats — a bottom dock on phones,
    // a left rail wider — so pages carry padding to stay clear of it.
    <div
      data-theme={profile.themePreset}
      data-app-theme={profile.themePreset}
      className="min-h-lvh bg-bg pb-32 text-ink sm:pb-12 sm:pl-[92px]"
    >
      <I18nProvider locale={locale} remember={!cookieLocale}>
        {/* Calls ring on every page, so the provider wraps the whole shell. */}
        <CallProvider>
          {needsVerify && account && <VerifyBanner email={account.email} />}
          {children}
        </CallProvider>
        <AppNav
          username={profile.username}
          avatarUrl={profile.avatarUrl}
          displayName={profile.displayName}
          unread={unread}
          mode={profile.themePreset}
          activity={unseenActivity}
        />
        <Shortcuts username={profile.username} />
      </I18nProvider>
    </div>
  );
}
