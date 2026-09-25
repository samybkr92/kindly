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

  const HELP_SECTIONS = [
    {
      title: 'Security & Login FAQs',
      items: [
        {
          q: 'How do password resets work?',
          a: 'Request a password reset from the login screen by tapping "Forgot password?". We generate a secure single-use reset link that works for 1 hour. In development environments without an SMTP provider, the direct reset link will be displayed on screen for immediate testing.',
        },
        {
          q: 'How do I confirm my email address?',
          a: 'When you create an account or request a new confirmation link, we issue a secure verification link valid for 24 hours. Tapping the link confirms your email address instantly.',
        },
        {
          q: 'How does multi-account switching work?',
          a: 'You can add up to 5 accounts on one device. Tap "Add account" in Settings to log into a second account. You can switch between active accounts with one tap from Settings without re-entering your password.',
        },
      ],
    },
    {
      title: 'Stories, Archive & Music FAQs',
      items: [
        {
          q: 'How long do stories stay visible?',
          a: 'Active stories appear in the story rail at the top of your feed for 24 hours. After 24 hours, stories expire from your followers\' feed and are automatically preserved in your private Story Archive.',
        },
        {
          q: 'Where can I find my past stories?',
          a: 'Go to your Profile tab and tap "View Archive", or navigate to Settings → Archive. You can replay, watch, or delete any of your past archived stories at any time.',
        },
        {
          q: 'How do I add music to a post or story?',
          a: 'Tap "Add music" when creating a post or story. You can search millions of songs from Apple\'s music catalogue, preview 30-second clips, and attach your track with an interactive music badge.',
        },
      ],
    },
    {
      title: 'Privacy & Account Safety FAQs',
      items: [
        {
          q: 'What happens when I make my account private?',
          a: 'Only people you approve as followers will be able to see your posts, stories, boards, and kind words. People who don\'t follow you will only see your display name, username, bio, and cover photo.',
        },
        {
          q: 'How do I block or report someone?',
          a: 'Tap the options menu (...) on any profile or post to report inappropriate content or block the user. Blocked users cannot view your profile, posts, or message you.',
        },
        {
          q: 'How do I export my data or delete my account?',
          a: 'Go to Settings → Account. You can download a full archive of your profile data or permanently delete your account by typing DELETE and confirming your password.',
        },
      ],
    },
  ];

  return (
    <SettingsScreen title={t('settings.help')}>
      {HELP_SECTIONS.map((sec) => (
        <Group key={sec.title} title={sec.title}>
          {sec.items.map((item, idx) => (
            <details key={idx} className="group">
              <summary
                className="flex min-h-[56px] cursor-pointer list-none items-center gap-3 px-4 py-3 text-[15px] font-semibold
                           text-ink transition-colors hover:bg-ink/[0.035] [&::-webkit-details-marker]:hidden"
              >
                <span className="min-w-0 flex-1">{item.q}</span>
                <ChevronDownIcon size={17} className="shrink-0 text-muted transition-transform group-open:rotate-180" />
              </summary>
              <p className="px-4 pb-4 text-[14px] leading-relaxed text-muted">{item.a}</p>
            </details>
          ))}
        </Group>
      ))}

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
