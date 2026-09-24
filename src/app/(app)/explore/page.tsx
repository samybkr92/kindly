import Link from 'next/link';
import { getSessionUserId } from '@/lib/auth/session';
import { getExploreFeed } from '@/lib/db/repositories/posts';
import { searchProfiles } from '@/lib/db/repositories/profiles';
import { Avatar, Card } from '@/components/ui/primitives';
import { SearchIcon } from '@/components/ui/icons';
import { ExploreClient } from './ExploreClient';
import { getT } from '@/lib/i18n/server';

import { PAGE_COLUMN, TopBar } from '@/components/TopBar';
import { SuggestionsStrip } from '@/components/SuggestionsStrip';
import { suggestProfiles, trendingTags } from '@/lib/db/repositories/discover';
import { peopleOpenTo } from '@/lib/db/repositories/profile-extras';
import { OPEN_TO, type OpenTo } from '@/lib/validation/schemas';
import { OPEN_TO_LABEL } from '@/lib/profile/open-to';

export const metadata = { title: 'Explore' };
export const dynamic = 'force-dynamic';

const SUGGESTED_TAGS = [
  'film-photography', 'ceramics', 'bread', 'thrifting', 'plants',
  'vinyl', 'hiking', 'painting', 'zines', 'cooking',
];

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: { tag?: string; q?: string; open?: string };
}) {
  const userId = await getSessionUserId();
  const tag = searchParams.tag?.toLowerCase() ?? null;
  const q = searchParams.q?.trim() ?? '';
  const open = (OPEN_TO as readonly string[]).includes(searchParams.open ?? '') ? (searchParams.open as OpenTo) : null;

  const [page, people, trending, suggested, openPeople] = await Promise.all([
    getExploreFeed(userId, tag),
    q ? searchProfiles(q, userId) : Promise.resolve([]),
    trendingTags(12),
    userId && !q && !tag && !open ? suggestProfiles(userId, 10) : Promise.resolve([]),
    open ? peopleOpenTo(open, userId) : Promise.resolve([]),
  ]);
  // What people are actually posting under, topped up with a few starters so
  // a quiet week still offers something to tap.
  const chips = [...new Set([...trending.map((t) => t.tag), ...SUGGESTED_TAGS])].slice(0, 14);

  return (
    <>
      <TopBar title={getT()('nav.search')} />
      {/* Wider than the feed: a masonry grid needs room for columns. */}
      <main className={`k-enter ${PAGE_COLUMN} pb-10 pt-1`}>

      <form action="/explore" role="search" className="relative">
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
        <Card className="mt-4 divide-y divide-line">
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

      {/* LinkedIn's "open to", made personal: find people by what they'd
          love to be asked about. */}
      <section aria-labelledby="open-to" className="mt-6">
        <h2 id="open-to" className="text-[15px] font-bold text-ink">Meet people open to…</h2>
        <div className="k-no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6">
          {OPEN_TO.map((o) => (
            <Link
              key={o}
              href={open === o ? '/explore' : `/explore?open=${o}`}
              aria-current={open === o ? 'true' : undefined}
              className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition-colors ${
                open === o ? 'border-transparent bg-ink text-bg' : 'border-line text-ink hover:bg-ink/[0.06]'
              }`}
            >
              <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${open === o ? 'bg-bg' : 'bg-accent'}`} />
              {OPEN_TO_LABEL[o]}
            </Link>
          ))}
        </div>

        {open &&
          (openPeople.length === 0 ? (
            <p className="mt-4 text-sm text-muted">
              No one is open to {OPEN_TO_LABEL[open].toLowerCase()} yet. Add it to your profile in Settings and be
              the first.
            </p>
          ) : (
            <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {openPeople.map((p) => (
                <li key={p.id}>
                  <Link
                    href={`/u/${p.username}`}
                    className="k-card flex h-full flex-col items-center gap-2 p-4 text-center transition-transform active:scale-[0.98]"
                  >
                    <Avatar src={p.avatarUrl} name={p.displayName} size={64} />
                    <span className="min-w-0 max-w-full">
                      <span className="block truncate text-[14px] font-bold text-ink">{p.displayName}</span>
                      <span className="block truncate text-[12px] text-muted">@{p.username}</span>
                    </span>
                    <span className="line-clamp-2 text-[11.5px] leading-snug text-muted">
                      {p.openTo.map((x) => OPEN_TO_LABEL[x]).join(' · ')}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ))}
      </section>

      <div className="k-no-scrollbar -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6">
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
