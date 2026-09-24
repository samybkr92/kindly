import Link from 'next/link';
import { getT } from '@/lib/i18n/server';
import type { MessageKey } from '@/lib/i18n';
import { appVersion } from '@/lib/version';
import { SettingsScreen } from '@/components/settings/SettingsScreen';
import { Group, InfoRow, LinkRow, RowIcon } from '@/components/settings/parts';
import { ChevronDownIcon } from '@/components/ui/icons';
import { GlobeIcon, InfoIcon, LockIcon } from '@/components/ui/icons-more';
import { FeedbackForm } from './FeedbackForm';

export const metadata = { title: 'Help' };

const FAQ = ['private', 'accounts', 'push', 'save', 'block', 'kind', 'data', 'delete'] as const;

export default function SupportPage() {
  const t = getT();

  return (
    <SettingsScreen title={t('settings.help')}>
      <Group title={t('support.faq')}>
        {FAQ.map((id) => (
          <details key={id} className="group">
            <summary
              className="flex min-h-[56px] cursor-pointer list-none items-center gap-3 px-4 py-3 text-[15px] font-semibold
                         text-ink transition-colors hover:bg-ink/[0.035] [&::-webkit-details-marker]:hidden"
            >
              <span className="min-w-0 flex-1">{t(`faq.${id}.q` as MessageKey)}</span>
              <ChevronDownIcon size={17} className="shrink-0 text-muted transition-transform group-open:rotate-180" />
            </summary>
            <p className="px-4 pb-4 text-[14px] leading-relaxed text-muted">{t(`faq.${id}.a` as MessageKey)}</p>
          </details>
        ))}
      </Group>

      <Group id="report" title={t('support.report')} note={t('support.reportSub')}>
        <FeedbackForm />
      </Group>

      <Group id="about" title={t('support.about')}>
        <InfoRow icon={<RowIcon><InfoIcon size={19} /></RowIcon>} label={t('support.version')} value={appVersion()} />
        <InfoRow icon={<RowIcon><GlobeIcon size={19} /></RowIcon>} label={t('support.region')} value={t('support.regionValue')} />
        <LinkRow href="/privacy" icon={<RowIcon><LockIcon size={19} /></RowIcon>} label={t('settings.policy')} />
      </Group>

      <p className="mt-8 text-center text-[12px] text-muted">
        <Link href="/settings" className="hover:text-ink">kindly</Link> · {appVersion()}
      </p>
    </SettingsScreen>
  );
}
