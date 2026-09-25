'use client';

import Link from 'next/link';
import { useMemo, useState, useTransition } from 'react';
import type { ProfileMini } from '@/lib/db/dto';
import type { Locale } from '@/lib/validation/schemas';
import { useT } from '@/lib/i18n/client';
import { addAccountAction, logOutAction, logOutAllAction, switchAccountAction } from '@/app/actions/accounts';
import { ActionRow, Group, LinkRow, RowIcon } from '@/components/settings/parts';
import { Avatar, Empty } from '@/components/ui/primitives';
import {
  BookmarkIcon, CheckIcon, HeartIcon, MessageIcon, PersonIcon, SearchIcon, SparkleIcon,
} from '@/components/ui/icons';
import {
  AccessibilityIcon, BellIcon, BlockIcon, BoardsIcon, ChevronRightIcon, ClockIcon, FlagIcon, GlobeIcon, HelpIcon,
  InfoIcon, KeyIcon, LockIcon, LogOutIcon, SpeakerIcon, TimelineIcon, UserPlusIcon,
} from '@/components/ui/icons-more';

type Row = { href: string; icon: React.ReactNode; label: string; value?: React.ReactNode; keys: string };
type HubGroup = { id: string; title: string; rows: Row[] };

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * Settings, Instagram's way: one scrolling list of plain-language groups, a
 * search box that finds any setting by what it does, and the accounts on
 * this device at the foot — switch, add another, log out.
 */
export function SettingsHub({
  me,
  accounts,
  summary,
  version,
}: {
  me: ProfileMini;
  accounts: ProfileMini[];
  summary: { isPrivate: boolean; paused: boolean; locale: Locale; requests: number; blocked: number };
  version: string;
}) {
  const t = useT();
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const groups: HubGroup[] = useMemo(
    () => [
      {
        id: 'account',
        title: t('settings.g.account'),
        rows: [
          { href: '/settings/profile', icon: <PersonIcon size={19} />, label: t('settings.profile'),
            keys: 'photo avatar banner cover name username bio pronouns location interests mode theme dark grey beige open to' },
          { href: '/settings/about', icon: <SparkleIcon size={19} />, label: t('settings.about'),
            keys: 'hobbies skills languages currently favorites places links' },
          { href: '/settings/security', icon: <KeyIcon size={19} />, label: 'Password & Security',
            keys: 'password security 2fa sessions checkup login' },
          { href: '/settings/account', icon: <KeyIcon size={19} />, label: t('settings.account'),
            keys: 'email password verify confirm download data export delete account' },
        ],
      },
      {
        id: 'stuff',
        title: t('settings.g.stuff'),
        rows: [
          { href: '/archive', icon: <ClockIcon size={19} />, label: 'Archive', keys: 'archive stories posts history' },
          { href: '/saved', icon: <BookmarkIcon size={19} />, label: t('settings.saved'), keys: 'bookmarks collections' },
          { href: '/liked', icon: <HeartIcon size={19} />, label: t('settings.liked'), keys: 'likes loved' },
          { href: '/activity', icon: <ClockIcon size={19} />, label: t('settings.activity'), keys: 'history notifications' },
          { href: '/settings/boards', icon: <BoardsIcon size={19} />, label: t('settings.boards'), keys: 'collections' },
          { href: '/settings/timeline', icon: <TimelineIcon size={19} />, label: t('settings.timeline'),
            keys: 'milestones achievements' },
        ],
      },
      {
        id: 'notify',
        title: t('settings.g.notify'),
        rows: [
          { href: '/settings/notifications', icon: <BellIcon size={19} />, label: t('settings.notifications'),
            value: summary.paused ? t('settings.paused') : undefined, keys: 'push alerts pause mute' },
        ],
      },
      {
        id: 'privacy',
        title: t('settings.g.privacy'),
        rows: [
          { href: '/settings/privacy', icon: <LockIcon size={19} />, label: t('settings.privacy'),
            value: summary.isPrivate ? t('settings.private') : t('settings.public'), keys: 'private public' },
          ...(summary.isPrivate || summary.requests > 0
            ? [{ href: '/activity/requests', icon: <UserPlusIcon size={19} />, label: t('settings.requests'),
                 value: summary.requests > 0 ? summary.requests : undefined, keys: 'follow requests approve' }]
            : []),
          { href: '/settings/privacy#interactions', icon: <MessageIcon size={19} />, label: t('settings.interactions'),
            keys: 'dm direct messages comments who can' },
          { href: '/settings/blocked', icon: <BlockIcon size={19} />, label: t('settings.blocked'),
            value: summary.blocked > 0 ? summary.blocked : undefined, keys: 'block unblock' },
        ],
      },
      {
        id: 'app',
        title: t('settings.g.app'),
        rows: [
          { href: '/settings/accessibility', icon: <AccessibilityIcon size={19} />, label: t('settings.accessibility'),
            keys: 'text size font bigger larger motion animation contrast' },
          { href: '/settings/language', icon: <GlobeIcon size={19} />, label: t('settings.language'),
            value: summary.locale === 'fr' ? 'Français' : 'English', keys: 'language langue french english francais' },
          { href: '/settings/sound', icon: <SpeakerIcon size={19} />, label: t('settings.sound'),
            keys: 'sound audio ringtone vibration haptics' },
        ],
      },
      {
        id: 'support',
        title: t('settings.g.support'),
        rows: [
          { href: '/settings/support', icon: <HelpIcon size={19} />, label: t('settings.help'), keys: 'help faq questions' },
          { href: '/settings/support#report', icon: <FlagIcon size={19} />, label: t('settings.report'),
            keys: 'bug feedback contact problem' },
          { href: '/settings/support#about', icon: <InfoIcon size={19} />, label: t('settings.aboutKindly'), keys: 'version' },
          { href: '/privacy', icon: <LockIcon size={19} />, label: t('settings.policy'), keys: 'policy gdpr data' },
        ],
      },
    ],
    [t, summary]
  );

  const q = fold(query.trim());
  const words = q ? q.split(/\s+/) : [];
  const hits = words.length
    ? groups.flatMap((g) =>
        g.rows
          .filter((r) => {
            const hay = fold(`${r.label} ${r.keys} ${g.title}`);
            return words.every((w) => hay.includes(w));
          })
          .map((r) => ({ ...r, group: g.title }))
      )
    : [];
  const loginKeys = fold(`${t('settings.g.login')} log out sign out switch add account ${t('settings.addAccount')}`);
  const showLogin = !words.length || words.every((w) => loginKeys.includes(w));

  function switchTo(id: string) {
    setError(null);
    startTransition(async () => {
      const res = await switchAccountAction(id);
      if (res?.error) setError(res.error);
    });
  }

  return (
    <>
      <label className="relative mt-1 block">
        <span className="sr-only">{t('settings.search')}</span>
        <SearchIcon size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('settings.search')}
          className="h-11 w-full rounded-full bg-ink/[0.07] pl-10 pr-4 text-[16px] text-ink placeholder:text-muted
                     focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
        />
      </label>

      {words.length > 0 ? (
        hits.length > 0 ? (
          <Group>
            {hits.map((r) => (
              <LinkRow key={r.href} href={r.href} icon={<RowIcon>{r.icon}</RowIcon>} label={r.label} sub={r.group}
                       value={r.value} />
            ))}
          </Group>
        ) : (
          !showLogin && <Empty title={t('settings.noMatch', { q: query.trim() })} />
        )
      ) : (
        <>
          <Link
            href="/settings/profile"
            className="k-card mt-4 flex items-center gap-3.5 !rounded-[24px] p-4 transition-colors hover:bg-ink/[0.03]"
          >
            <span className="k-avatar-ring shrink-0">
              <Avatar src={me.avatarUrl} name={me.displayName} size={54} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[17px] font-extrabold tracking-[-0.02em] text-ink">{me.displayName}</span>
              <span className="block truncate text-[13px] text-muted">@{me.username}</span>
              <span className="mt-0.5 block truncate text-[12.5px] text-muted">{t('settings.editProfileSub')}</span>
            </span>
            <ChevronRightIcon size={18} className="shrink-0 text-muted/70" />
          </Link>

          <div className="mt-4 lg:mt-6 lg:columns-2 lg:gap-6 lg:[&>section]:mb-6 lg:[&>section]:mt-0">
            {groups.map((g) => (
              <Group key={g.id} title={g.title}>
                {g.rows.map((r) => (
                  <LinkRow key={r.href} href={r.href} icon={<RowIcon>{r.icon}</RowIcon>} label={r.label} value={r.value} />
                ))}
              </Group>
            ))}
          </div>
        </>
      )}

      {showLogin && (
        <div className="lg:w-1/2 lg:pr-3">
        <Group title={t('settings.g.login')}>
          {accounts.length > 0 && (
            <>
              <div className="flex min-h-[58px] items-center gap-3.5 px-4 py-3">
                <Avatar src={me.avatarUrl} name={me.displayName} size={36} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold text-ink">{me.displayName}</span>
                  <span className="block truncate text-[13px] text-muted">{t('settings.current')}</span>
                </span>
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-ink text-bg" aria-hidden>
                  <CheckIcon size={13} />
                </span>
              </div>
              {accounts.map((a) => (
                <ActionRow
                  key={a.id}
                  disabled={pending}
                  onClick={() => switchTo(a.id)}
                  icon={<Avatar src={a.avatarUrl} name={a.displayName} size={36} />}
                  label={<span aria-label={t('settings.switchTo', { name: '@' + a.username })}>{a.displayName}</span>}
                  sub={'@' + a.username}
                  trailing={
                    <span className="shrink-0 rounded-full border border-line px-3.5 py-1.5 text-[13px] font-semibold text-ink">
                      {t('settings.switch')}
                    </span>
                  }
                />
              ))}
            </>
          )}
          <form action={addAccountAction}>
            <ActionRow type="submit" icon={<RowIcon><UserPlusIcon size={19} /></RowIcon>} label={t('settings.addAccount')} />
          </form>
          <form action={logOutAction}>
            <ActionRow
              type="submit"
              danger
              icon={<RowIcon tone="danger"><LogOutIcon size={19} /></RowIcon>}
              label={t('settings.logOut', { name: '@' + me.username })}
            />
          </form>
          {accounts.length > 0 && (
            <form
              action={logOutAllAction}
              onSubmit={(e) => {
                if (!confirm(t('settings.logOutAllConfirm'))) e.preventDefault();
              }}
            >
              <ActionRow type="submit" danger icon={<RowIcon tone="danger"><LogOutIcon size={19} /></RowIcon>}
                         label={t('settings.logOutAll')} />
            </form>
          )}
        </Group>
        </div>
      )}
      {error && <p role="alert" className="mt-2 px-1 text-[13px] text-red-500">{error}</p>}

      <p className="mt-8 text-center text-[12px] text-muted">kindly · {version}</p>
    </>
  );
}
