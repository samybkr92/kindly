'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { KindlyMark } from './Logo';
import {
  CompassIcon, HomeIcon, MessageIcon, PersonIcon, PlusIcon, SettingsIcon,
} from './ui/icons';

/**
 * Bottom bar on phones, left rail on desktop.
 *
 * kindly is installed to a home screen far more often than it is opened on a
 * laptop, so the mobile shape is the primary one. Every target clears 48px,
 * and the active item is marked by weight and a dot rather than colour alone,
 * so it reads the same in dark, beige and grey.
 */
const ITEMS = [
  { href: '/feed', label: 'Feed', Icon: HomeIcon },
  { href: '/explore', label: 'Explore', Icon: CompassIcon },
  { href: '/compose', label: 'Post', Icon: PlusIcon },
  { href: '/messages', label: 'Messages', Icon: MessageIcon },
] as const;

export function AppNav({ username, unread }: { username: string | null; unread: number }) {
  const pathname = usePathname();
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <nav
      aria-label="Main"
      className="sticky bottom-0 z-30 border-t border-line bg-bg/85 backdrop-blur-md
                 sm:order-first sm:top-0 sm:h-dvh sm:w-60 sm:shrink-0 sm:self-start
                 sm:border-r sm:border-t-0 sm:bg-bg sm:backdrop-blur-none"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <Link
        href="/feed"
        className="hidden items-center gap-2.5 px-5 py-6 text-ink sm:flex"
        aria-label="kindly home"
      >
        <KindlyMark size={26} />
        <span className="font-display text-xl font-medium tracking-tight">kindly</span>
      </Link>

      <ul className="flex sm:flex-col sm:gap-1 sm:px-3">
        {ITEMS.map(({ href, label, Icon }) => {
          const active = isActive(href);
          return (
            <li key={href} className="flex-1 sm:flex-none">
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`group relative flex min-h-[54px] flex-col items-center justify-center gap-1
                            text-[10px] tracking-wide
                            sm:min-h-0 sm:flex-row sm:justify-start sm:gap-3 sm:rounded-xl
                            sm:px-3.5 sm:py-2.5 sm:text-[15px] sm:tracking-normal
                            ${active
                              ? 'font-medium text-ink sm:bg-ink/[0.07]'
                              : 'text-muted hover:text-ink sm:hover:bg-ink/[0.04]'}`}
              >
                <span className="relative">
                  <Icon size={22} />
                  {href === '/messages' && unread > 0 && (
                    <span
                      className="absolute -right-1.5 -top-1 min-w-[16px] rounded-full bg-accent px-1
                                 text-[9px] font-semibold leading-4 text-bg"
                      aria-label={`${unread} unread`}
                    >
                      {unread > 9 ? '9+' : unread}
                    </span>
                  )}
                </span>
                <span>{label}</span>

                {/* Active marker that does not rely on colour alone. */}
                {active && (
                  <span
                    aria-hidden
                    className="absolute bottom-1 h-[3px] w-[3px] rounded-full bg-accent sm:hidden"
                  />
                )}
              </Link>
            </li>
          );
        })}

        <li className="flex-1 sm:flex-none">
          <Link
            href={username ? `/u/${username}` : '/onboarding'}
            aria-current={pathname.startsWith('/u/') ? 'page' : undefined}
            className={`relative flex min-h-[54px] flex-col items-center justify-center gap-1
                        text-[10px] tracking-wide
                        sm:min-h-0 sm:flex-row sm:justify-start sm:gap-3 sm:rounded-xl
                        sm:px-3.5 sm:py-2.5 sm:text-[15px] sm:tracking-normal
                        ${pathname.startsWith('/u/')
                          ? 'font-medium text-ink sm:bg-ink/[0.07]'
                          : 'text-muted hover:text-ink sm:hover:bg-ink/[0.04]'}`}
          >
            <PersonIcon size={22} />
            <span>You</span>
          </Link>
        </li>
      </ul>

      <div className="mt-auto hidden px-3 pb-5 pt-8 sm:block">
        <Link
          href="/settings"
          className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[15px]
                      ${isActive('/settings')
                        ? 'bg-ink/[0.07] font-medium text-ink'
                        : 'text-muted hover:bg-ink/[0.04] hover:text-ink'}`}
        >
          <SettingsIcon size={20} />
          <span>Settings</span>
        </Link>
      </div>
    </nav>
  );
}
