import { PAGE_COLUMN, TopBar } from '@/components/TopBar';

/** Every settings sub-screen: the shared header (back to Settings) and column. */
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
      <main className={`k-enter ${PAGE_COLUMN} pb-14 pt-1`}>{children}</main>
    </>
  );
}
