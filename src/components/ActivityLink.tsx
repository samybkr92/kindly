import Link from 'next/link';
import { HeartIcon } from './ui/icons';

/** The heart that opens Activity, with a dot when something new happened. */
export function ActivityLink({ unseen }: { unseen: boolean }) {
  return (
    <Link
      href="/activity"
      aria-label={unseen ? 'Activity, new' : 'Activity'}
      className="relative flex h-10 w-10 items-center justify-center rounded-full text-ink transition-transform active:scale-90"
    >
      <HeartIcon size={25} />
      {unseen && (
        <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-accent shadow-[0_0_0_2px_rgb(var(--k-bg))]" />
      )}
    </Link>
  );
}
