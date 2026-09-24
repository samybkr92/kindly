import { PAGE_COLUMN, TopBar } from '@/components/TopBar';
import { SettingsNav } from './SettingsNav';

/**
 * Every settings sub-screen: the shared header (back to Settings) and
 * column. On wide screens Settings' own menu sits beside the screen, so the
 * width is used and every other setting stays one click away.
 */
export function SettingsScreen({
  title,
  back = '/settings',
  children,
}: {
  title: string;
  back?: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <TopBar title={title} back={back} />
      <main className={`k-enter ${PAGE_COLUMN} pb-14 pt-1`}>
        <div className="lg:flex lg:gap-10">
          <SettingsNav />
          <div className="min-w-0 flex-1 lg:max-w-[640px]">{children}</div>
        </div>
      </main>
    </>
  );
}
