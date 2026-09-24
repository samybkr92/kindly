import { redirect } from 'next/navigation';
import { getSessionUserId } from '@/lib/auth/session';
import { getOwnProfile } from '@/lib/db/repositories/profiles';
import { getT } from '@/lib/i18n/server';
import { SettingsScreen } from '@/components/settings/SettingsScreen';
import { ProfileForm } from './ProfileForm';

export const metadata = { title: 'Edit profile' };
export const dynamic = 'force-dynamic';

export default async function EditProfilePage() {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');
  const profile = await getOwnProfile(userId);
  if (!profile) redirect('/onboarding');

  return (
    <SettingsScreen title={getT()('settings.profile')}>
      <div className="mt-2">
        <ProfileForm profile={profile} />
      </div>
    </SettingsScreen>
  );
}
