'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useT } from '@/lib/i18n/client';
import type { MessageKey } from '@/lib/i18n';
import { BookmarkIcon, HeartIcon, PersonIcon, SparkleIcon } from '@/components/ui/icons';
import {
  AccessibilityIcon, BellIcon, BlockIcon, BoardsIcon, GlobeIcon, HelpIcon, KeyIcon, LockIcon, SpeakerIcon,
  TimelineIcon,
} from '@/components/ui/icons-more';

type Row = { href: string; label: MessageKey; icon: React.ReactNode };

const GROUPS: { title: MessageKey; rows: Row[] }[] = [
  {
    title: 'settings.g.account',
    rows: [
      { href: '/settings/profile', label: 'settings.profile', icon: <PersonIcon size={18} /> },
      { href: '/settings/about', label: 'settings.about', icon: <SparkleIcon size={18} /> },
      { href: '/settings/account', label: 'settings.account', icon: <KeyIcon size={18} /> },
    ],
  },
  {
    title: 'settings.g.stuff',
    rows: [
      { href: '/saved', label: 'settings.saved', icon: <BookmarkIcon size={18} /> },
      { href: '/liked', label: 'settings.liked', icon: <HeartIcon size={18} /> },
      { href: '/settings/boards', label: 'settings.boards', icon: <BoardsIcon size={18} /> },
      { href: '/settings/timeline', label: 'settings.timeline', icon: <TimelineIcon size={18} /> },
    ],
  },
  {
    title: 'settings.g.privacy',
    rows: [
      { href: '/settings/notifications', label: 'settings.notifications', icon: <BellIcon size={18} /> },
      { href: '/settings/privacy', label: 'settings.privacy', icon: <LockIcon size={18} /> },
      { href: '/settings/blocked', label: 'settings.blocked', icon: <BlockIcon size={18} /> },
    ],
  },
  {
    title: 'settings.g.app',
    rows: [
      { href: '/settings/accessibility', label: 'settings.accessibility', icon: <AccessibilityIcon size={18} /> },
      { href: '/settings/language', label: 'settings.language', icon: <GlobeIcon size={18} /> },
      { href: '/settings/sound', label: 'settings.sound', icon: <SpeakerIcon size={18} /> },
      { href: '/settings/support', label: 'settings.help', icon: <HelpIcon size={18} /> },
    ],
  },
];

/**
 * Settings' own menu beside each screen on wide screens (Instagram desktop):
 * the place you are is highlighted, every other one is a click away. Phones
 * don't show it — they go back to the Settings list instead.
 */
export function SettingsNav() {
  const t = useT();
  const path = usePathname();

  return (
    <nav aria-label={t('settings.title')} className="hidden w-[248px] shrink-0 lg:block">
      <div className="k-no-scrollbar sticky top-32 flex max-h-[calc(100dvh-9rem)] flex-col gap-4 overflow-y-auto pb-8 pt-2">
        {GROUPS.map((g) => (
          <div key={g.title}>
            <p className="mb-1 px-3 text-[11.5px] font-bold uppercase tracking-[0.06em] text-muted">{t(g.title)}</p>
            <ul>
              {g.rows.map((r) => {
                const on = path === r.href;
                return (
                  <li key={r.href}>
                    <Link
                      href={r.href}
                      aria-current={on ? 'page' : undefined}
                      className={`flex h-10 items-center gap-3 rounded-xl px-3 text-[14px] font-semibold transition-colors ${
                        on ? 'k-active k-active-ink' : 'text-ink/80 hover:bg-ink/[0.05] hover:text-ink'
                      }`}
                    >
                      <span aria-hidden className="shrink-0">{r.icon}</span>
                      <span className="truncate">{t(r.label)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}
