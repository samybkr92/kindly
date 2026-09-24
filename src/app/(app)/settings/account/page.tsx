import { redirect } from 'next/navigation';
import { getSessionUserId } from '@/lib/auth/session';
import { emailConfigured } from '@/lib/auth/mailer';
import { getOwnSettings } from '@/lib/db/repositories/settings';
import { getT, getViewerLocale } from '@/lib/i18n/server';
import { SettingsScreen } from '@/components/settings/SettingsScreen';
import { Group, InfoRow, LinkRow, RowIcon } from '@/components/settings/parts';
import { ClockIcon, DownloadIcon, MailIcon } from '@/components/ui/icons-more';
import { ChangePassword, DeleteAccount, ResendConfirmation } from './AccountForms';

export const metadata = { title: 'Password and account' };
export const dynamic = 'force-dynamic';

export default async function AccountSettingsPage() {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');
  const settings = await getOwnSettings(userId);
  if (!settings) redirect('/onboarding');
  const t = getT();
  const joined = new Date(settings.createdAt).toLocaleDateString(getViewerLocale() === 'fr' ? 'fr-FR' : 'en-GB', {
    month: 'long',
    year: 'numeric',
  });

  return (
    <SettingsScreen title={t('settings.account')}>
      <Group>
        <InfoRow
          icon={<RowIcon><MailIcon size={19} /></RowIcon>}
          label={t('account.email')}
          sub={<span className="break-all">{settings.email}</span>}
          value={
            <span className={settings.emailVerified ? 'text-muted' : 'font-semibold text-red-500'}>
              {settings.emailVerified ? t('account.verified') : t('account.unverified')}
            </span>
          }
        />
        {!settings.emailVerified && emailConfigured() && <ResendConfirmation email={settings.email} />}
        <InfoRow icon={<RowIcon><ClockIcon size={19} /></RowIcon>} label={t('account.joined')} value={joined} />
      </Group>

      <Group title={t('account.password')}>
        <ChangePassword />
      </Group>

      <Group title={t('account.data')}>
        <LinkRow
          href="/api/export"
          external
          icon={<RowIcon><DownloadIcon size={19} /></RowIcon>}
          label={t('account.download')}
          sub={t('account.downloadSub')}
        />
      </Group>

      <Group title={t('account.danger')}>
        <DeleteAccount />
      </Group>
    </SettingsScreen>
  );
}
