'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ThemePreset } from '@/lib/validation/schemas';
import { KindlyGlyph } from './Logo';
import { ModeSwitch } from './ModeSwitch';
import { Avatar } from './ui/primitives';
import { HeartIcon, HomeIcon, MessageIcon, SearchIcon, SlidersIcon } from './ui/icons';

/**
 * Navigation, two shapes of the same thing.
 *
 * Phones: a floating pill dock along the bottom — five destinations, each an
 * icon over a label, with one highlight pill that slides (with a small
 * spring) to the active tab. It steps aside inside a conversation, where the
 * composer owns the bottom.
 *
 * Wider screens: a floating vertical rail on the left, Instagram's layout
 * made our own — the bare swirl on top, the destinations in the middle with
 * the same sliding highlight running vertically and labels on hover, and at
 * the foot a one-tap mode switch and Settings.
 *
 * Both style themselves through mode tokens: a dark pill in true black,
 * frosted glass in grey, printed paper in beige.
 */

function PlusGlyph({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
         strokeWidth={1.8} strokeLinecap="round" aria-hidden>
      <path d="M12 4.5v15M4.5 12h15" />
    </svg>
  );
}

type Item = { href: string; label: string; match: string[] };

function ItemIcon({ label, avatarUrl, displayName, on, size }: {
  label: string; avatarUrl: string | null; displayName: string; on: boolean; size: number;
}) {
  if (label === 'Home') return <HomeIcon size={size} />;
  if (label === 'Search') return <SearchIcon size={size} />;
  if (label === 'Create') return <PlusGlyph size={size} />;
  if (label === 'Inbox') return <MessageIcon size={size} />;
  if (label === 'Activity') return <HeartIcon size={size} />;
  return (
    <span className={`block rounded-full ${on ? 'ring-2 ring-current' : ''}`}>
      <Avatar src={avatarUrl} name={displayName} size={size} />
    </span>
  );
}

function UnreadDot() {
  return (
    <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-accent shadow-[0_0_0_2px_var(--k-dock-bg)]" />
  );
}

export function AppNav({
  username,
  avatarUrl,
  displayName,
  unread,
  mode,
  activity,
}: {
  username: string;
  avatarUrl: string | null;
  displayName: string;
  unread: number;
  mode: ThemePreset;
  /** Something new in Activity since it was last opened. */
  activity: boolean;
}) {
  const pathname = usePathname();
  const own = `/u/${username}`;

  const isOn = (m: string) =>
    m.endsWith('/') ? pathname.startsWith(m) : pathname === m || pathname.startsWith(`${m}/`);
  const activeIn = (list: Item[]) => list.findIndex((item) => item.match.some(isOn));

  const home: Item = { href: '/feed', label: 'Home', match: ['/feed', '/p/'] };
  const search: Item = { href: '/explore', label: 'Search', match: ['/explore'] };
  const create: Item = { href: '/compose', label: 'Create', match: ['/compose'] };
  const inbox: Item = { href: '/messages', label: 'Inbox', match: ['/messages'] };
  const you: Item = { href: own, label: 'You', match: [own] };
  const heart: Item = { href: '/activity', label: 'Activity', match: ['/activity'] };

  // Create sits in the middle of the thumb's reach on a phone; on the rail it
  // follows the places you go, the way a sidebar reads top to bottom.
  const dockItems = [home, search, create, inbox, you];
  const railItems = [home, search, inbox, heart, create, you];
  const dockActive = activeIn(dockItems);
  const railActive = activeIn(railItems);
  const inThread = pathname.startsWith('/messages/');

  const inboxLabel = unread > 0 ? `Inbox, ${unread} unread` : undefined;

  return (
    <>
      {/* ---- Phone: bottom dock ---- */}
      {!inThread && (
        <nav
          aria-label="Main"
          className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 sm:hidden"
          style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
        >
          <ul className="k-dock pointer-events-auto relative flex w-full max-w-[440px] rounded-full p-1.5">
            {dockActive >= 0 && (
              <span
                aria-hidden
                className="k-active k-slide absolute inset-y-1.5 left-1.5 rounded-full"
                style={{
                  width: `calc((100% - 0.75rem) / ${dockItems.length})`,
                  transform: `translateX(${dockActive * 100}%)`,
                }}
              />
            )}
            {dockItems.map((item, i) => {
              const on = i === dockActive;
              return (
                <li key={item.href} className="relative z-10 flex-1">
                  <Link
                    href={item.href}
                    aria-current={on ? 'page' : undefined}
                    aria-label={item.label === 'Inbox' ? inboxLabel : undefined}
                    className={`flex h-[54px] flex-col items-center justify-center gap-[3px] text-[10.5px]
                                transition-[color,transform] duration-200 active:scale-90
                                ${on ? 'k-active-ink font-semibold' : 'font-medium text-muted hover:text-ink'}`}
                  >
                    <span className="relative">
                      <ItemIcon label={item.label} avatarUrl={avatarUrl} displayName={displayName} on={on} size={22} />
                      {item.label === 'Inbox' && unread > 0 && <UnreadDot />}
                    </span>
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}

      {/* ---- Wider screens: left rail ---- */}
      <nav
        aria-label="Main"
        className="k-dock fixed bottom-3 left-3 top-3 z-40 hidden w-[76px] flex-col items-center rounded-[34px] py-5 sm:flex"
      >
        <Link
          href="/feed"
          aria-label="kindly home"
          className="flex h-12 w-12 items-center justify-center text-ink transition-transform active:scale-90"
        >
          <KindlyGlyph size={34} />
        </Link>

        <ul className="relative mt-auto flex w-full flex-col px-2.5">
          {railActive >= 0 && (
            <span
              aria-hidden
              className="k-active k-slide absolute inset-x-2.5 top-0 h-14 rounded-[20px]"
              style={{ transform: `translateY(${railActive * 100}%)` }}
            />
          )}
          {railItems.map((item, i) => {
            const on = i === railActive;
            return (
              <li key={item.href} className="group relative z-10">
                <Link
                  href={item.href}
                  aria-current={on ? 'page' : undefined}
                  aria-label={item.label === 'Inbox' ? inboxLabel ?? 'Inbox' : item.label}
                  className={`flex h-14 items-center justify-center transition-[color,transform] duration-200 active:scale-90
                              ${on ? 'k-active-ink' : 'text-muted hover:text-ink'}`}
                >
                  <span className="relative">
                    <ItemIcon label={item.label} avatarUrl={avatarUrl} displayName={displayName} on={on} size={24} />
                    {item.label === 'Inbox' && unread > 0 && <UnreadDot />}
                    {item.label === 'Activity' && activity && <UnreadDot />}
                  </span>
                </Link>
                <span
                  aria-hidden
                  className="k-dock pointer-events-none absolute left-full top-1/2 ml-4 -translate-y-1/2 translate-x-[-4px]
                             whitespace-nowrap rounded-full px-3 py-1.5 text-[12px] font-semibold text-ink opacity-0
                             transition-[opacity,transform] duration-150 group-hover:translate-x-0 group-hover:opacity-100"
                >
                  {item.label}
                </span>
              </li>
            );
          })}
        </ul>

        <div className="mt-auto flex flex-col items-center gap-1">
          <ModeSwitch
            initial={mode}
            className="flex h-12 w-12 items-center justify-center rounded-2xl text-muted transition-[color,transform]
                       hover:text-ink active:scale-90"
          />
          <Link
            href="/settings"
            aria-label="Settings"
            aria-current={isOn('/settings') ? 'page' : undefined}
            className={`flex h-12 w-12 items-center justify-center rounded-2xl transition-[color,transform] active:scale-90 ${
              isOn('/settings') ? 'k-active k-active-ink' : 'text-muted hover:text-ink'
            }`}
          >
            <SlidersIcon size={22} />
          </Link>
        </div>
      </nav>
    </>
  );
}
