import Link from 'next/link';
import { KindlyMark } from './Logo';

/**
 * Slim header, phones only.
 *
 * The desktop rail already carries the wordmark; on mobile the content
 * otherwise started at the very top edge with no sense of what app this is.
 * Hidden on sm+ so the mark is never shown twice.
 */
export function TopBar({ title, action }: { title?: string; action?: React.ReactNode }) {
  return (
    <header
      className="sticky top-0 z-20 flex items-center gap-2.5 border-b border-line
                 bg-bg/85 px-4 py-3 backdrop-blur-md sm:hidden"
      style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
    >
      <Link href="/feed" className="flex items-center gap-2 text-ink" aria-label="kindly home">
        <KindlyMark size={22} />
        <span className="font-display text-lg font-medium tracking-tight">
          {title ?? 'kindly'}
        </span>
      </Link>
      {action && <div className="ml-auto">{action}</div>}
    </header>
  );
}
