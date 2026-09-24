import { redirect } from 'next/navigation';
import { getSessionUserId } from '@/lib/auth/session';
import { getOwnSettings } from '@/lib/db/repositories/settings';
import { getT } from '@/lib/i18n/server';
import { SettingsScreen } from '@/components/settings/SettingsScreen';
import { NotificationSettings } from './NotificationSettings';

export const metadata = { title: 'Notifications' };
export const dynamic = 'force-dynamic';

export default async function NotificationsPage() {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');
  const settings = await getOwnSettings(userId);
  if (!settings) redirect('/onboarding');

  return (
    <SettingsScreen title={getT()('settings.notifications')}>
      <NotificationSettings initialNotify={settings.notify} initialPausedUntil={settings.pausedUntil} />
    </SettingsScreen>
  );
}
