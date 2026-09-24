import Link from 'next/link';
import { BackIcon } from './ui/icons';
import { KindlyLogo } from './Logo';

/**
 * The page column every page is laid out in, and its header's too, so a
 * title always starts exactly where the page's content does. One reading
 * column on phones and tablets; from lg it opens up to 1000px and each page
 * fills it (a side column, more grid columns, two panes), never a narrow
 * strip in a sea of background.
 */
export const PAGE_COLUMN = 'mx-auto w-full max-w-xl px-4 sm:px-6 lg:max-w-[1000px] lg:px-8';

// Line height leaves room for descenders: `truncate` clips to the line box,
// and at leading-none the tails of g, p and y ("Settings", "New post",
// "Activity") were cut off.
const TITLE =
  'min-w-0 truncate text-[30px] font-extrabold leading-[1.25] tracking-[-0.04em] text-ink sm:text-[34px]';

/**
 * Page header, every page, every width: a big, heavy title on a translucent
 * bar that stays put as the page scrolls under it.
 *
 * The title sits in the SAME place on every page: same column, same padding,
 * same row height whether or not there are actions beside it. A back button
 * gets its own small row above the title (iOS large-title style) instead of
 * pushing the title sideways.
 *
 * `brand` shows the flat logo on phones (the feed, Instagram-style); wider
 * screens carry the logo in the rail, so they show the title there instead.
 * `children` sit under the title row, inside the same column (a search box).
 */
export function TopBar({
  title = 'kindly',
  action,
  back,
  brand = false,
  children,
}: {
  title?: string;
  action?: React.ReactNode;
  back?: string;
  /** The feed's header: the logo on phones, the title from sm up. */
  brand?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <header className="k-bar sticky top-0 z-30" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <div className={`${PAGE_COLUMN} pb-3 pt-4 sm:pt-6`}>
        {back && (
          <Link
            href={back}
            aria-label="Back"
            className="k-dock mb-2.5 flex h-9 w-9 items-center justify-center rounded-full text-ink transition active:scale-90"
          >
            <BackIcon size={18} />
          </Link>
        )}
        <div className="flex min-h-[40px] items-center gap-3">
          {brand ? (
            <>
              <h1 className="text-ink sm:hidden">
                <KindlyLogo size={30} />
              </h1>
              <h1 className={`${TITLE} hidden sm:block`}>{title}</h1>
            </>
          ) : (
            <h1 className={TITLE}>{title}</h1>
          )}
          {action && <div className="ml-auto flex shrink-0 items-center gap-2">{action}</div>}
        </div>
        {children}
      </div>
    </header>
  );
}

/** The header's shape while a page loads, so nothing jumps when it arrives. */
export function TopBarSkeleton() {
  return (
    <div className="k-bar sticky top-0 z-30" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <div className={`${PAGE_COLUMN} pb-3 pt-4 sm:pt-6`}>
        <div className="flex min-h-[40px] items-center">
          <div className="k-skeleton h-[26px] w-36 rounded-full sm:h-[30px]" />
        </div>
      </div>
    </div>
  );
}
