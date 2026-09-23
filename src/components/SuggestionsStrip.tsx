import Link from 'next/link';
import type { Suggestion } from '@/lib/db/repositories/discover';
import { FollowButton } from './FollowButton';
import { Avatar } from './ui/primitives';

/** "People to follow" as a swipeable row of cards — Search, before any query. */
export function SuggestionsStrip({ people }: { people: Suggestion[] }) {
  if (people.length === 0) return null;
  return (
    <section className="mt-5">
      <h2 className="mb-2 text-[15px] font-bold text-ink">People to follow</h2>
      <ul className="k-no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6">
        {people.map((p) => (
          <li key={p.id} className="k-card flex w-[150px] shrink-0 snap-start flex-col items-center !rounded-[24px] p-4 text-center">
            <Link href={`/u/${p.username}`} className="flex flex-col items-center">
              <Avatar src={p.avatarUrl} name={p.displayName} size={64} />
              <span className="mt-2 block w-full truncate text-sm font-bold text-ink">{p.displayName}</span>
              <span className="block w-full truncate text-xs text-muted">{p.reason}</span>
            </Link>
            <FollowButton targetId={p.id} initialFollowing={false} size="sm" className="mt-3 w-full" />
          </li>
        ))}
      </ul>
    </section>
  );
}
