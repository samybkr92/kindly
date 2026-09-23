import Link from 'next/link';
import { BackIcon } from './ui/icons';
import { KindlyLogo } from './Logo';

/**
 * Page header, every width: a big, heavy title — the page names itself the
 * way iOS large titles do — on a translucent bar that stays put as the page
 * scrolls under it.
 *
 * `brand` shows the flat logo instead of a title (the feed, Instagram-style)
 * — phones only: wider screens already carry it at the top of the rail;
 * `back` adds a round back button; `action` sits at the right; `wide` matches
 * pages laid out wider than the feed column (Explore's grid).
 */
export function TopBar({
  title = 'kindly',
  action,
  back,
  wide = false,
  brand = false,
}: {
  title?: string;
  action?: React.ReactNode;
  back?: string;
  wide?: boolean;
  /** The feed's header: the logo itself instead of a title. */
  brand?: boolean;
}) {
  return (
    <header
      className={`k-bar sticky top-0 z-30 ${brand ? 'sm:hidden' : ''}`}
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      <div
        className={`mx-auto flex w-full items-center gap-3 px-4 pb-3 pt-4 sm:px-6 sm:pt-6 ${
          wide ? 'max-w-4xl' : 'max-w-xl'
        }`}
      >
        {back && (
          <Link
            href={back}
            aria-label="Back"
            className="k-dock flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink
                       transition-transform active:scale-90"
          >
            <BackIcon size={20} />
          </Link>
        )}
        {brand ? (
          <h1 className="text-ink">
            <KindlyLogo size={30} />
          </h1>
        ) : (
          <h1 className="min-w-0 truncate text-[30px] font-extrabold leading-none tracking-[-0.04em] text-ink sm:text-[34px]">
            {title}
          </h1>
        )}
        {action && <div className="ml-auto flex shrink-0 items-center gap-2">{action}</div>}
      </div>
    </header>
  );
}
