import { redirect } from 'next/navigation';
import { getSessionUserId } from '@/lib/auth/session';
import { listBlocked } from '@/lib/db/repositories/social';
import { getT } from '@/lib/i18n/server';
import { SettingsScreen } from '@/components/settings/SettingsScreen';
import { BlockedList } from './BlockedList';

export const metadata = { title: 'Blocked' };
export const dynamic = 'force-dynamic';

export default async function BlockedPage() {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');
  const blocked = await listBlocked(userId);
  const t = getT();

  return (
    <SettingsScreen title={t('settings.blocked')} back="/settings/privacy">
      <p className="mb-1 mt-1 px-1 text-[13px] leading-relaxed text-muted">{t('privacy.blockedNote')}</p>
      <BlockedList initial={blocked} />
    </SettingsScreen>
  );
}
