import { redirect } from 'next/navigation';
import { getSessionUserId } from '@/lib/auth/session';
import { getOwnProfile } from '@/lib/db/repositories/profiles';
import { getT } from '@/lib/i18n/server';
import { AboutEditor } from '@/components/about/AboutEditor';
import { SettingsScreen } from '@/components/settings/SettingsScreen';

export const metadata = { title: 'About you' };
export const dynamic = 'force-dynamic';

export default async function AboutSettingsPage() {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');
  const profile = await getOwnProfile(userId);
  if (!profile) redirect('/onboarding');

  return (
    <SettingsScreen title={getT()('settings.about')}>
      <div className="mt-2">
        <AboutEditor about={profile.about} />
      </div>
    </SettingsScreen>
  );
}
