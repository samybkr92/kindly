import { PAGE_COLUMN, TopBarSkeleton } from '@/components/TopBar';

/**
 * Shown the instant a tab is tapped, while the server renders the page.
 *
 * Every page here reads the database, so without this a tap looked like it
 * did nothing for a few hundred milliseconds. A skeleton in the shape of a
 * post answers the tap immediately; the nav stays put because it lives in the
 * layout, which is not re-rendered.
 */
export default function Loading() {
  return (
    <>
    <TopBarSkeleton />
    <div className={`k-enter ${PAGE_COLUMN} pb-10 pt-1`} aria-busy="true" aria-label="Loading">
      <div className="flex gap-4 pb-4">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="flex flex-col items-center gap-1.5">
            <div className="k-skeleton h-[66px] w-[66px] rounded-full" />
            <div className="k-skeleton h-2 w-10 rounded-full" />
          </div>
        ))}
      </div>

      {[0, 1].map((i) => (
        <div key={i} className="k-card mt-5 overflow-hidden">
          <div className="flex items-center gap-2.5 px-4 py-3.5">
            <div className="k-skeleton h-9 w-9 rounded-full" />
            <div className="flex flex-col gap-1.5">
              <div className="k-skeleton h-2.5 w-28 rounded-full" />
              <div className="k-skeleton h-2 w-16 rounded-full" />
            </div>
          </div>
          <div className="k-skeleton aspect-[4/5] w-full" />
          <div className="flex flex-col gap-2 px-4 py-4">
            <div className="k-skeleton h-2.5 w-3/4 rounded-full" />
            <div className="k-skeleton h-2.5 w-1/2 rounded-full" />
          </div>
        </div>
      ))}
    </div>
    </>
  );
}
