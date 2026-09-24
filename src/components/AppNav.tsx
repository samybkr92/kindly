'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { ThemePreset } from '@/lib/validation/schemas';
import { useT } from '@/lib/i18n/client';
import type { MessageKey } from '@/lib/i18n';
import { KindlyGlyph } from './Logo';
import { ModeSwitch } from './ModeSwitch';
import { Avatar } from './ui/primitives';
import { HeartIcon, HomeIcon, MessageIcon, SearchIcon, SlidersIcon } from './ui/icons';
import { BarShape, type BarGeometry } from './nav/CurvedBar';

/**
 * Navigation, two shapes of the same thing.
 *
 * Phones: a floating bar along the bottom — the kindly mark in its own
 * circle, then five destinations. The bar's top edge rises into a smooth
 * hill over the tab you are on; pick another and the hill glides across to
 * it while the icon lifts into it, takes the accent colour and gets a dot.
 * It steps aside inside a conversation, where the composer owns the bottom.
 *
 * Wider screens: the same bar standing up as a rail on the left, its hill
 * rising to the right beside the current place, with the mode switch and
 * Settings at the foot.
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
    <span className={`block rounded-full transition-shadow ${on ? 'shadow-[0_0_0_2px_rgb(var(--k-accent))]' : ''}`}>
      <Avatar src={avatarUrl} name={displayName} size={size} />
    </span>
  );
}

function UnreadDot() {
  return (
    <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-accent shadow-[0_0_0_2px_rgb(var(--k-bg))]" />
  );
}

/** Measures where each tab's centre sits along the bar, and the bar's length. */
function useTrack(axis: 'x' | 'y') {
  const box = useRef<HTMLDivElement>(null);
  const tabs = useRef<(HTMLElement | null)[]>([]);
  const [track, setTrack] = useState<{ length: number; centers: number[] } | null>(null);

  const measure = useCallback(() => {
    const el = box.current;
    if (!el) return;
    const b = el.getBoundingClientRect();
    const length = axis === 'x' ? b.width : b.height;
    if (!length) return;
    const centers = tabs.current.map((t) => {
      if (!t) return -1;
      const r = t.getBoundingClientRect();
      return axis === 'x' ? r.left + r.width / 2 - b.left : r.top + r.height / 2 - b.top;
    });
    setTrack((prev) =>
      prev && prev.length === length && prev.centers.every((c, i) => Math.abs(c - centers[i]) < 0.5)
        ? prev
        : { length, centers }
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

const DOCK = { thickness: 62, rise: 15 };
const RAIL = { thickness: 76, rise: 12 };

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

  const isOn = (m: string) =>
    m.endsWith('/') ? pathname.startsWith(m) : pathname === m || pathname.startsWith(`${m}/`);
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

  const dockGeo: BarGeometry | null = dock.track
    ? { length: dock.track.length, ...DOCK, plateau: 10, shoulder: 22 }
    : null;
  const railGeo: BarGeometry | null = rail.track
    ? { length: rail.track.length, ...RAIL, plateau: 12, shoulder: 21 }
    : null;
  const railIndex = railActive >= 0 ? railActive : settingsOn ? railItems.length : -1;

  return (
    <>
      {/* ---- Phone: bottom bar ---- */}
      {!inThread && (
        <nav
          aria-label={t('nav.main')}
          className="k-nozoom pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-2.5 sm:hidden"
          style={{ paddingBottom: 'max(10px, env(safe-area-inset-bottom))' }}
        >
          <div ref={dock.box} className="relative w-full max-w-[440px]" style={{ height: DOCK.thickness + DOCK.rise }}>
            {dockGeo && (
              <BarShape
                geometry={dockGeo}
                center={dockActive >= 0 ? dock.track!.centers[dockActive + 1] : null}
              />
            )}
            <div
              className={`pointer-events-auto absolute inset-x-0 bottom-0 flex items-center pl-[7px] pr-[22px] ${
                dockGeo ? '' : 'k-dock rounded-full'
              }`}
              style={{ height: DOCK.thickness }}
            >
              <Link
                href="/feed"
                aria-label={t('nav.homeLink')}
                ref={(el) => {
                  dock.tabs.current[0] = el;
                }}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-ink/[0.07] text-ink
                           shadow-[inset_0_0_0_1px_var(--k-dock-border)] transition-transform active:scale-90"
              >
                <KindlyGlyph size={25} />
              </Link>
              <ul className="flex min-w-0 flex-1">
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
                        aria-current={on ? 'page' : undefined}
                        aria-label={item.key === 'inbox' ? inboxLabel : undefined}
                        className="relative flex h-[62px] flex-col items-center justify-center"
                      >
                        <span
                          className="flex max-w-full flex-col items-center gap-[3px] transition-transform duration-300"
                          style={{ transform: on ? 'translateY(-8px)' : 'none' }}
                        >
                          <span
                            className={`relative transition-[transform,color] duration-300 ${
                              on ? 'text-[rgb(var(--k-accent))]' : 'text-muted'
                            }`}
                            style={{ transform: on ? 'translateY(-4px) scale(1.1)' : 'none' }}
                          >
                            <ItemIcon k={item.key} avatarUrl={avatarUrl} displayName={displayName} on={on} size={22} />
                            {item.key === 'inbox' && unread > 0 && <UnreadDot />}
                          </span>
                          <span
                            className={`max-w-full truncate px-0.5 text-[clamp(9.5px,2.8vw,10.5px)] leading-none transition-colors duration-300 ${
                              on ? 'font-bold text-ink' : 'font-medium text-muted'
                            }`}
                          >
                            {label(item.key)}
                          </span>
                        </span>
                        <span
                          aria-hidden
                          className="absolute bottom-[7px] h-[5px] w-[5px] rounded-full bg-[rgb(var(--k-accent))]
                                     transition-[transform,opacity] duration-300"
                          style={{ transform: on ? 'scale(1)' : 'scale(0)', opacity: on ? 1 : 0 }}
                        />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </nav>
      )}

      {/* ---- Wider screens: left rail ---- */}
      <nav
        aria-label={t('nav.main')}
        className="k-nozoom pointer-events-none fixed bottom-3 left-3 top-3 z-40 hidden sm:block"
        style={{ width: RAIL.thickness + RAIL.rise }}
      >
        <div ref={rail.box} className="relative h-full w-full">
          {railGeo && (
            <BarShape
              vertical
              geometry={railGeo}
              center={railIndex >= 0 ? rail.track!.centers[railIndex] : null}
            />
          )}
          <div
            className={`pointer-events-auto absolute bottom-0 left-0 top-0 flex flex-col items-center py-5 ${
              railGeo ? '' : 'k-dock rounded-[38px]'
            }`}
            style={{ width: RAIL.thickness }}
          >
            <Link href="/feed" aria-label={t('nav.homeLink')} className="flex h-12 w-12 items-center justify-center text-ink">
              <KindlyGlyph size={34} />
            </Link>

            <ul className="mt-auto flex w-full flex-col">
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
                      aria-current={on ? 'page' : undefined}
                      aria-label={item.key === 'inbox' ? inboxLabel : label(item.key)}
                      className={`relative flex h-14 items-center justify-center transition-colors duration-300 ${
                        on ? 'text-[rgb(var(--k-accent))]' : 'text-muted hover:text-ink'
                      }`}
                    >
                      <span
                        className="relative transition-transform duration-300"
                        style={{ transform: on ? 'translateX(5px) scale(1.08)' : 'none' }}
                      >
                        <ItemIcon k={item.key} avatarUrl={avatarUrl} displayName={displayName} on={on} size={24} />
                        {item.key === 'inbox' && unread > 0 && <UnreadDot />}
                        {item.key === 'activity' && activity && <UnreadDot />}
                      </span>
                      <span
                        aria-hidden
                        className="absolute bottom-[6px] left-1/2 h-[5px] w-[5px] rounded-full bg-[rgb(var(--k-accent))]
                                   transition-[transform,opacity] duration-300"
                        style={{
                          transform: on ? 'translateX(3px) scale(1)' : 'translateX(3px) scale(0)',
                          opacity: on ? 1 : 0,
                        }}
                      />
                    </Link>
                    <span
                      aria-hidden
                      className="k-dock pointer-events-none absolute left-full top-1/2 ml-5 -translate-y-1/2 translate-x-[-4px]
                                 whitespace-nowrap rounded-full px-3 py-1.5 text-[12px] font-semibold text-ink opacity-0
                                 transition-[opacity,transform] duration-150 group-hover:translate-x-0 group-hover:opacity-100"
                    >
                      {label(item.key)}
                    </span>
                  </li>
                );
              })}
            </ul>

            <div className="mt-auto flex flex-col items-center gap-1">
              <ModeSwitch
                initial={mode}
                className="flex h-12 w-12 items-center justify-center rounded-2xl text-muted transition-colors hover:text-ink"
              />
              <Link
                href="/settings"
                ref={(el) => {
                  rail.tabs.current[railItems.length] = el;
                }}
                aria-label={t('nav.settings')}
                aria-current={settingsOn ? 'page' : undefined}
                className={`flex h-12 w-12 items-center justify-center rounded-2xl transition-colors duration-300 ${
                  settingsOn ? 'text-[rgb(var(--k-accent))]' : 'text-muted hover:text-ink'
                }`}
              >
                <span
                  className="transition-transform duration-300"
                  style={{ transform: settingsOn ? 'translateX(5px)' : 'none' }}
                >
                  <SlidersIcon size={22} />
                </span>
              </Link>
            </div>
          </div>
        </div>
      </nav>
    </>
  );
}
