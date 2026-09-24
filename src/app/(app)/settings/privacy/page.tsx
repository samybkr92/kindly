import { redirect } from 'next/navigation';
import { getSessionUserId } from '@/lib/auth/session';
import { getOwnSettings } from '@/lib/db/repositories/settings';
import { countFollowRequests } from '@/lib/db/repositories/requests';
import { listBlocked } from '@/lib/db/repositories/social';
import { getT } from '@/lib/i18n/server';
import { SettingsScreen } from '@/components/settings/SettingsScreen';
import { PrivacySettings } from './PrivacySettings';

export const metadata = { title: 'Account privacy' };
export const dynamic = 'force-dynamic';

export default async function PrivacySettingsPage() {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');
  const [settings, requests, blocked] = await Promise.all([
    getOwnSettings(userId),
    countFollowRequests(userId),
    listBlocked(userId),
  ]);
  if (!settings) redirect('/onboarding');

  return (
    <SettingsScreen title={getT()('settings.privacy')}>
      <PrivacySettings
        initial={{ isPrivate: settings.isPrivate, messages: settings.messages, comments: settings.comments }}
        requests={requests}
        blocked={blocked.length}
      />
    </SettingsScreen>
  );
}
