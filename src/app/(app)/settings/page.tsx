import { redirect } from 'next/navigation';
import { getSessionUserId } from '@/lib/auth/session';
import { getOwnProfile } from '@/lib/db/repositories/profiles';
import { listBlocked } from '@/lib/db/repositories/social';
import { listAchievements, listBoards } from '@/lib/db/repositories/boards';
import { toObjectId } from '@/lib/db/dto';
import { SettingsClient } from './SettingsClient';

import { TopBar } from '@/components/TopBar';

export const metadata = { title: 'Settings' };
export const dynamic = 'force-dynamic';

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: { tab?: string };
}) {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');

  const profile = await getOwnProfile(userId);
  if (!profile) redirect('/onboarding');

  const profileId = toObjectId(profile.id)!;
  const [blocked, boards, achievements] = await Promise.all([
    listBlocked(userId),
    listBoards(profileId, userId),
    listAchievements(profileId, userId),
  ]);

  return (
    <>
      <TopBar title="Settings" />
      <main className="k-enter mx-auto w-full max-w-xl px-4 pb-8 pt-4">
      <h1 className="hidden font-display text-2xl text-ink sm:block">Settings</h1>
      <div className="mt-5">
        <SettingsClient
          profile={profile}
          blocked={blocked}
          boards={boards}
          achievements={achievements}
          initialTab={searchParams.tab}
        />
      </div>
      </main>
    </>
  );
}
