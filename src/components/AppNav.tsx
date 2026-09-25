'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ThemePreset } from '@/lib/validation/schemas';
import { useT } from '@/lib/i18n/client';
import type { MessageKey } from '@/lib/i18n';
import { KindlyGlyph } from './Logo';
import { ModeSwitch } from './ModeSwitch';
import { Avatar } from './ui/primitives';
import { HeartIcon, HomeIcon, MessageIcon, SearchIcon, SlidersIcon } from './ui/icons';
import { ArchLine, type ArchGeometry } from './nav/CurvedBar';

/**
 * Navigation, after the black Pinterest-redesign bar.
 *
 * Phones: a thick floating pill along the bottom — the kindly mark in its
 * own raised circle, then five tabs. A fine accent line comes out from
 * behind the mark, runs along the bottom of the bar and rises into an arch
 * around the tab you are on; pick another and the arch glides over to it.
 * The chosen tab's icon takes the accent colour with a dot beneath it. The
 * bar steps aside inside a conversation, where the composer owns the bottom.
 *
 * Wider screens: the same bar standing up as a rail on the left, its line
 * running down the left side and arching around the current place.
 *
 * Every surface comes from mode tokens: black in dark, frosted glass in
 * grey, printed paper in beige.
 */

function PlusGlyph({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
         strokeWidth={1.8} strokeLinecap="round" aria-hidden>
      <path d="M12 4.5v15M4.5 12h15" />
    </svg>
  );
}

type Key = 'home' | 'search' | 'create' | 'inbox' | 'you' | 'activity';
type Item = { key: Key; href: string; match: string[] };

function ItemIcon({ k, avatarUrl, displayName, on, size }: {
  k: Key; avatarUrl: string | null; displayName: string; on: boolean; size: number;
}) {
  if (k === 'home') return <HomeIcon size={size} />;
  if (k === 'search') return <SearchIcon size={size} />;
  if (k === 'create') return <PlusGlyph size={size} />;
  if (k === 'inbox') return <MessageIcon size={size} />;
  if (k === 'activity') return <HeartIcon size={size} filled={on} />;
  return (
    <span className={`block rounded-full transition-shadow ${on ? 'shadow-[0_0_0_2px_rgb(var(--k-nav-accent))]' : ''}`}>
      <Avatar src={avatarUrl} name={displayName} size={size} />
    </span>
  );
}

function UnreadDot() {
  return (
    <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-[rgb(var(--k-nav-accent))] shadow-[0_0_0_2px_rgb(var(--k-bg))]" />
  );
}

/**
 * Measures the bar (inside its border) and where each tab's centre sits
 * along it, again whenever the bar resizes.
 */
function useTrack(axis: 'x' | 'y') {
  const box = useRef<HTMLDivElement>(null);
  const tabs = useRef<(HTMLElement | null)[]>([]);
  const [track, setTrack] = useState<{ length: number; thickness: number; centers: number[]; sizes: number[] } | null>(
    null
  );

  const measure = useCallback(() => {
    const el = box.current;
    if (!el) return;
    const b = el.getBoundingClientRect();
    const length = axis === 'x' ? el.clientWidth : el.clientHeight;
    const thickness = axis === 'x' ? el.clientHeight : el.clientWidth;
    if (!length) return;
    const originX = b.left + el.clientLeft;
    const originY = b.top + el.clientTop;
    const rects = tabs.current.map((t) => t?.getBoundingClientRect() ?? null);
    const centers = rects.map((r) =>
      !r ? -1 : axis === 'x' ? r.left + r.width / 2 - originX : r.top + r.height / 2 - originY
    );
    const sizes = rects.map((r) => (!r ? 0 : axis === 'x' ? r.width : r.height));
    setTrack((prev) =>
      prev &&
      prev.length === length &&
      prev.thickness === thickness &&
      prev.centers.every((c, i) => Math.abs(c - centers[i]) < 0.5)
        ? prev
        : { length, thickness, centers, sizes }
    );
  }, [axis]);

  useLayoutEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    if (box.current) ro.observe(box.current);
    return () => ro.disconnect();
  }, [measure]);

  return { box, tabs, track };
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
  const t = useT();
  const pathname = usePathname();
  const own = `/u/${username}`;

  // The tab you tap is "on" at once, so the arch starts gliding the moment
  // your finger lifts rather than after the next page has loaded (on a phone
  // that wait made the move look like a jump). The real path takes over as
  // soon as it changes.
  const [tapped, setTapped] = useState<string | null>(null);
  const [logoSpinning, setLogoSpinning] = useState(false);
  useEffect(() => setTapped(null), [pathname]);
  const here = tapped ?? pathname;

  const handleLogoClick = (href = '/feed') => {
    setTapped(href);
    setLogoSpinning(true);
    setTimeout(() => setLogoSpinning(false), 750);
  };

  const isOn = (m: string) =>
    m.endsWith('/') ? here.startsWith(m) : here === m || here.startsWith(`${m}/`);
  const activeIn = (list: Item[]) => list.findIndex((item) => item.match.some(isOn));

  const home: Item = { key: 'home', href: '/feed', match: ['/feed', '/p/'] };
  const search: Item = { key: 'search', href: '/explore', match: ['/explore'] };
  const create: Item = { key: 'create', href: '/compose', match: ['/compose'] };
  const inbox: Item = { key: 'inbox', href: '/messages', match: ['/messages'] };
  const you: Item = { key: 'you', href: own, match: [own] };
  const heart: Item = { key: 'activity', href: '/activity', match: ['/activity'] };

  // Create sits in the middle of the thumb's reach on a phone; on the rail it
  // follows the places you go, the way a sidebar reads top to bottom.
  const dockItems = [home, search, create, inbox, you];
  const railItems = [home, search, inbox, heart, create, you];
  const dockActive = activeIn(dockItems);
  const railActive = activeIn(railItems);
  const settingsOn = isOn('/settings');
  const inThread = pathname.startsWith('/messages/');

  const label = (k: Key) => t(`nav.${k}` as MessageKey);
  const inboxLabel = unread > 0 ? t('nav.inboxUnread', { n: unread }) : label('inbox');

  const dock = useTrack('x');
  const rail = useTrack('y');

  // Dock: tab 0 is the logo (the line starts behind it); tabs 1–5 the items.
  const dockGeo: ArchGeometry | null = dock.track
    ? {
        length: dock.track.length,
        thickness: dock.track.thickness,
        item: dock.track.sizes[1] || 56,
        // Starts at the logo disc's edge, as if coming out from behind it.
        from: dock.track.centers[0] + 18,
        to: dock.track.length - dock.track.thickness / 2,
        wrapEnd: true,
        fadeIn: 8,
        fadeOut: 22,
      }
    : null;
  const railGeo: ArchGeometry | null = rail.track
    ? {
        length: rail.track.length,
        thickness: rail.track.thickness,
        item: rail.track.sizes[0] || 56,
        from: rail.track.centers[0] - 64,
        to: rail.track.centers[railItems.length - 1] + 64,
        fadeIn: 30,
        fadeOut: 30,
      }
    : null;

  return (
    <>
      {/* ---- Phone: bottom bar ---- */}
      {!inThread && (
        <nav
          aria-label={t('nav.main')}
          className="k-nozoom pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 sm:hidden"
          style={{ paddingBottom: 'max(10px, env(safe-area-inset-bottom))' }}
        >
          <div
            ref={dock.box}
            className="k-dock k-navbar pointer-events-auto relative flex h-[70px] w-full max-w-[460px] items-center rounded-full pl-[7px] pr-5"
          >
            {dockGeo && (
              <ArchLine geometry={dockGeo} center={dockActive >= 0 ? dock.track!.centers[dockActive + 1] : null} />
            )}
            <Link
              href="/feed"
              onClick={() => handleLogoClick('/feed')}
              aria-label={t('nav.homeLink')}
              ref={(el) => {
                dock.tabs.current[0] = el;
              }}
              className="k-nav-logo relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-full"
            >
              <KindlyGlyph size={25} animated={logoSpinning ? 'spin' : 'interactive'} />
            </Link>
            <ul className="relative z-10 ml-1 flex min-w-0 flex-1">
              {dockItems.map((item, i) => {
                const on = i === dockActive;
                return (
                  <li
                    key={item.key}
                    className="min-w-0 flex-1"
                    ref={(el) => {
                      dock.tabs.current[i + 1] = el;
                    }}
                  >
                    <Link
                      href={item.href}
                      onClick={() => setTapped(item.href)}
                      aria-current={on ? 'page' : undefined}
                      aria-label={item.key === 'inbox' ? inboxLabel : undefined}
                      className="flex h-[68px] flex-col items-center justify-center"
                    >
                      <span
                        className={`relative transition-[color,transform] duration-300 ${
                          on ? 'scale-[1.06] text-[rgb(var(--k-nav-accent))]' : 'text-muted'
                        }`}
                      >
                        <ItemIcon k={item.key} avatarUrl={avatarUrl} displayName={displayName} on={on} size={22} />
                        {item.key === 'inbox' && unread > 0 && <UnreadDot />}
                      </span>
                      <span
                        aria-hidden
                        className="mt-[2px] h-[4px] w-[4px] rounded-full bg-[rgb(var(--k-nav-accent))] transition-[transform,opacity] duration-300"
                        style={{ transform: on ? 'scale(1)' : 'scale(0)', opacity: on ? 1 : 0 }}
                      />
                      <span
                        className={`mt-px max-w-full truncate text-[clamp(9.5px,2.8vw,10.5px)] leading-tight tracking-[-0.015em] transition-colors duration-300 ${
                          on ? 'font-bold text-ink' : 'font-medium text-muted'
                        }`}
                      >
                        {label(item.key)}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </nav>
      )}

      {/* ---- Wider screens: left rail ---- */}
      <nav
        aria-label={t('nav.main')}
        className="k-nozoom pointer-events-none fixed bottom-3 left-3 top-3 z-40 hidden w-[76px] sm:block"
      >
        <div
          ref={rail.box}
          className="k-dock k-navbar pointer-events-auto relative flex h-full w-full flex-col items-center rounded-[38px] py-5"
        >
          {railGeo && (
            <ArchLine vertical geometry={railGeo} center={railActive >= 0 ? rail.track!.centers[railActive] : null} />
          )}
          <Link
            href="/feed"
            onClick={() => handleLogoClick('/feed')}
            aria-label={t('nav.homeLink')}
            className="k-nav-logo relative z-10 flex h-[52px] w-[52px] items-center justify-center rounded-full"
          >
            <KindlyGlyph size={28} animated={logoSpinning ? 'spin' : 'interactive'} />
          </Link>

          <ul className="relative z-10 mt-auto flex w-full flex-col">
            {railItems.map((item, i) => {
              const on = i === railActive;
              return (
                <li
                  key={item.key}
                  className="group relative"
                  ref={(el) => {
                    rail.tabs.current[i] = el;
                  }}
                >
                  <Link
                    href={item.href}
                    onClick={() => setTapped(item.href)}
                    aria-current={on ? 'page' : undefined}
                    aria-label={item.key === 'inbox' ? inboxLabel : label(item.key)}
                    className={`flex h-14 flex-col items-center justify-center transition-colors duration-300 ${
                      on ? 'text-[rgb(var(--k-nav-accent))]' : 'text-muted hover:text-ink'
                    }`}
                  >
                    <span className={`relative transition-transform duration-300 ${on ? 'scale-[1.06]' : ''}`}>
                      <ItemIcon k={item.key} avatarUrl={avatarUrl} displayName={displayName} on={on} size={24} />
                      {item.key === 'inbox' && unread > 0 && <UnreadDot />}
                      {item.key === 'activity' && activity && <UnreadDot />}
                    </span>
                    <span
                      aria-hidden
                      className="mt-[4px] h-[4px] w-[4px] rounded-full bg-[rgb(var(--k-nav-accent))] transition-[transform,opacity] duration-300"
                      style={{ transform: on ? 'scale(1)' : 'scale(0)', opacity: on ? 1 : 0 }}
                    />
                  </Link>
                  <span
                    aria-hidden
                    className="k-dock pointer-events-none absolute left-full top-1/2 ml-4 -translate-y-1/2 translate-x-[-4px]
                               whitespace-nowrap rounded-full px-3 py-1.5 text-[12px] font-semibold text-ink opacity-0
                               transition-[opacity,transform] duration-150 group-hover:translate-x-0 group-hover:opacity-100"
                  >
                    {label(item.key)}
                  </span>
                </li>
              );
            })}
          </ul>

          <div className="relative z-10 mt-auto flex flex-col items-center gap-1">
            <ModeSwitch
              initial={mode}
              className="flex h-12 w-12 items-center justify-center rounded-2xl text-muted transition-colors hover:text-ink"
            />
            <Link
              href="/settings"
              onClick={() => setTapped('/settings')}
              aria-label={t('nav.settings')}
              aria-current={settingsOn ? 'page' : undefined}
              className={`flex h-12 w-12 items-center justify-center rounded-2xl transition-colors duration-300 ${
                settingsOn ? 'k-active k-active-ink' : 'text-muted hover:text-ink'
              }`}
            >
              <SlidersIcon size={22} />
            </Link>
          </div>
        </div>
      </nav>
    </>
  );
}
