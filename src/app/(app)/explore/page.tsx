import Link from 'next/link';
import { getSessionUserId } from '@/lib/auth/session';
import { getExploreFeed } from '@/lib/db/repositories/posts';
import { searchProfiles } from '@/lib/db/repositories/profiles';
import { Avatar, Card } from '@/components/ui/primitives';
import { SearchIcon } from '@/components/ui/icons';
import { ExploreClient } from './ExploreClient';

import { TopBar } from '@/components/TopBar';
import { SuggestionsStrip } from '@/components/SuggestionsStrip';
import { suggestProfiles, trendingTags } from '@/lib/db/repositories/discover';

export const metadata = { title: 'Explore' };
export const dynamic = 'force-dynamic';

const SUGGESTED_TAGS = [
  'film-photography', 'ceramics', 'bread', 'thrifting', 'plants',
  'vinyl', 'hiking', 'painting', 'zines', 'cooking',
];

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: { tag?: string; q?: string };
}) {
  const userId = await getSessionUserId();
  const tag = searchParams.tag?.toLowerCase() ?? null;
  const q = searchParams.q?.trim() ?? '';

  const [page, people, trending, suggested] = await Promise.all([
    getExploreFeed(userId, tag),
    q ? searchProfiles(q, userId) : Promise.resolve([]),
    trendingTags(12),
    userId && !q && !tag ? suggestProfiles(userId, 10) : Promise.resolve([]),
  ]);
  // What people are actually posting under, topped up with a few starters so
  // a quiet week still offers something to tap.
  const chips = [...new Set([...trending.map((t) => t.tag), ...SUGGESTED_TAGS])].slice(0, 14);

  return (
    <>
      <TopBar title="Search" wide />
      {/* Wider than the feed: a masonry grid needs room for columns. */}
      <main className="k-enter mx-auto w-full max-w-4xl px-4 pb-10 pt-1 sm:px-6">

      <form action="/explore" role="search" className="relative max-w-xl">
        <SearchIcon
          size={18}
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
        />
        <input
          name="q"
          type="search"
          defaultValue={q}
          aria-label="Search people"
          placeholder="Find people by name or interest"
          className="w-full rounded-full border border-line bg-surface py-2.5 pl-10 pr-4 text-[16px]
                     text-ink placeholder:text-muted focus:border-accent focus:outline-none"
        />
      </form>

      {people.length > 0 && (
        <Card className="mt-4 max-w-xl divide-y divide-line">
          {people.map((p) => (
            <Link key={p.id} href={`/u/${p.username}`} className="flex items-center gap-3 p-3 hover:bg-ink/5">
              <Avatar src={p.avatarUrl} name={p.displayName} size={38} />
              <div className="min-w-0">
                <p className="truncate font-display text-sm text-ink">{p.displayName}</p>
                <p className="truncate text-xs text-muted">@{p.username}</p>
              </div>
            </Link>
          ))}
        </Card>
      )}

      <div className="k-no-scrollbar -mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6">
        <Link
          href="/explore"
          className={`shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
            !tag ? 'bg-ink text-bg' : 'bg-ink/[0.06] text-ink hover:bg-ink/10'
          }`}
        >
          Everything
        </Link>
        {chips.map((t) => (
          <Link
            key={t}
            href={`/explore?tag=${encodeURIComponent(t)}`}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
              tag === t ? 'bg-ink text-bg' : 'bg-ink/[0.06] text-ink hover:bg-ink/10'
            }`}
          >
            {t}
          </Link>
        ))}
      </div>

      <SuggestionsStrip people={suggested} />

      <div className="mt-6">
        <ExploreClient
          initial={page.items}
          initialCursor={page.nextCursor}
          viewerId={userId?.toHexString() ?? null}
          tag={tag}
        />
      </div>
      </main>
    </>
  );
}
