'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { KindlyTile } from './Logo';
import { Avatar } from './ui/primitives';
import { HomeIcon, MessageIcon, SearchIcon } from './ui/icons';

/**
 * The dock: one floating pill at the bottom of every screen, phone or desktop.
 *
 * The logo tile anchors the left end; five destinations share the rest
 * equally, each an icon over a label. A single highlight pill slides (with a
 * little spring) to whichever is active, so moving between tabs reads as
 * motion rather than a jump. Each mode styles it through tokens: a dark pill
 * in true black, frosted glass in grey, printed paper in beige.
 *
 * It steps aside inside a conversation, where the composer owns the bottom.
 */

function PlusGlyph({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
         strokeWidth={1.8} strokeLinecap="round" aria-hidden>
      <path d="M12 4.5v15M4.5 12h15" />
    </svg>
  );
}

export function AppNav({
  username,
  avatarUrl,
  displayName,
  unread,
}: {
  username: string;
  avatarUrl: string | null;
  displayName: string;
  unread: number;
}) {
  const pathname = usePathname();
  if (pathname.startsWith('/messages/')) return null;

  const own = `/u/${username}`;
  const items = [
    { href: '/feed', label: 'Home', match: ['/feed', '/p/'] },
    { href: '/explore', label: 'Search', match: ['/explore'] },
    { href: '/compose', label: 'Create', match: ['/compose'] },
    { href: '/messages', label: 'Inbox', match: ['/messages'] },
    { href: own, label: 'You', match: [own, '/settings'] },
  ] as const;

  const isOn = (m: string) =>
    m.endsWith('/') ? pathname.startsWith(m) : pathname === m || pathname.startsWith(`${m}/`);
  const active = items.findIndex((item) => item.match.some(isOn));

  return (
    <nav
      aria-label="Main"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3"
      style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
    >
      <div className="k-dock pointer-events-auto flex w-full max-w-[520px] items-center gap-1.5 rounded-full p-1.5">
        <Link
          href="/feed"
          aria-label="kindly home"
          className="shrink-0 transition-transform active:scale-90"
        >
          <KindlyTile size={50} />
        </Link>

        <ul className="relative flex flex-1">
          {active >= 0 && (
            <span
              aria-hidden
              className="k-active k-slide absolute inset-y-0 left-0 rounded-full"
              style={{ width: `${100 / items.length}%`, transform: `translateX(${active * 100}%)` }}
            />
          )}

          {items.map((item, i) => {
            const on = i === active;
            return (
              <li key={item.href} className="relative z-10 flex-1">
                <Link
                  href={item.href}
                  aria-current={on ? 'page' : undefined}
                  aria-label={item.label === 'Inbox' && unread > 0 ? `Inbox, ${unread} unread` : undefined}
                  className={`flex h-[50px] flex-col items-center justify-center gap-[3px] text-[10.5px]
                              transition-[color,transform] duration-200 active:scale-90
                              ${on ? 'k-active-ink font-semibold' : 'font-medium text-muted hover:text-ink'}`}
                >
                  <span className="relative">
                    {item.label === 'Home' && <HomeIcon size={22} />}
                    {item.label === 'Search' && <SearchIcon size={22} />}
                    {item.label === 'Create' && <PlusGlyph size={22} />}
                    {item.label === 'Inbox' && <MessageIcon size={22} />}
                    {item.label === 'You' && (
                      <span className={`block rounded-full ${on ? 'ring-2 ring-current' : ''}`}>
                        <Avatar src={avatarUrl} name={displayName} size={22} />
                      </span>
                    )}
                    {item.label === 'Inbox' && unread > 0 && (
                      <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-accent shadow-[0_0_0_2px_var(--k-dock-bg)]" />
                    )}
                  </span>
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
