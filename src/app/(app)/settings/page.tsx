import { redirect } from 'next/navigation';
import { getSessionUserId } from '@/lib/auth/session';
import { validSavedAccountIds } from '@/lib/auth/accounts';
import { getOwnProfile } from '@/lib/db/repositories/profiles';
import { listBlocked } from '@/lib/db/repositories/social';
import { accountMinis, getOwnSettings } from '@/lib/db/repositories/settings';
import { countFollowRequests } from '@/lib/db/repositories/requests';
import { getT } from '@/lib/i18n/server';
import { appVersion } from '@/lib/version';
import { PAGE_COLUMN, TopBar } from '@/components/TopBar';
import { SettingsHub } from './SettingsHub';

export const metadata = { title: 'Settings' };
export const dynamic = 'force-dynamic';

/** Old links (?tab=about from a profile) now each have their own screen. */
const MOVED = ['profile', 'about', 'boards', 'timeline', 'privacy'];

export default async function SettingsPage({ searchParams }: { searchParams: { tab?: string } }) {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');
  if (searchParams.tab && MOVED.includes(searchParams.tab)) redirect(`/settings/${searchParams.tab}`);

  const me = userId.toHexString();
  const [profile, settings, requests, blocked, savedIds] = await Promise.all([
    getOwnProfile(userId),
    getOwnSettings(userId),
    countFollowRequests(userId),
    listBlocked(userId),
    validSavedAccountIds(me),
  ]);
  if (!profile || !settings) redirect('/onboarding');
  const accounts = await accountMinis(savedIds);
  const t = getT();

  return (
    <>
      <TopBar title={t('settings.title')} back={`/u/${profile.username}`} />
      <main className={`k-enter ${PAGE_COLUMN} pb-14 pt-1`}>
        <SettingsHub
          me={{ id: profile.id, username: profile.username, displayName: profile.displayName, avatarUrl: profile.avatarUrl }}
          accounts={accounts}
          summary={{
            isPrivate: settings.isPrivate,
            paused: Boolean(settings.pausedUntil),
            locale: settings.locale,
            requests,
            blocked: blocked.length,
          }}
          version={appVersion()}
        />
      </main>
    </>
  );
}
