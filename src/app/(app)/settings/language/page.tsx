import { redirect } from 'next/navigation';
import { getSessionUserId } from '@/lib/auth/session';
import { getT, getViewerLocale } from '@/lib/i18n/server';
import { SettingsScreen } from '@/components/settings/SettingsScreen';
import { LanguageSettings } from './LanguageSettings';

export const metadata = { title: 'Language' };
export const dynamic = 'force-dynamic';

export default async function LanguagePage() {
  if (!(await getSessionUserId())) redirect('/login');
  return (
    <SettingsScreen title={getT()('settings.language')}>
      <LanguageSettings current={getViewerLocale()} />
    </SettingsScreen>
  );
}
