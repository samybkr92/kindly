import { redirect } from 'next/navigation';
import { getSessionUserId } from '@/lib/auth/session';
import { listAchievements } from '@/lib/db/repositories/boards';
import { getT } from '@/lib/i18n/server';
import { SettingsScreen } from '@/components/settings/SettingsScreen';
import { TimelineEditor } from './TimelineEditor';

export const metadata = { title: 'Timeline' };
export const dynamic = 'force-dynamic';

export default async function TimelineSettingsPage() {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');
  const achievements = await listAchievements(userId, userId);

  return (
    <SettingsScreen title={getT()('settings.timeline')}>
      <div className="mt-2">
        <TimelineEditor achievements={achievements} />
      </div>
    </SettingsScreen>
  );
}
