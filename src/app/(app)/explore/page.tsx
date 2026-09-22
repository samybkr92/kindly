import Link from 'next/link';
import { getSessionUserId } from '@/lib/auth/session';
import { getExploreFeed } from '@/lib/db/repositories/posts';
import { searchProfiles } from '@/lib/db/repositories/profiles';
import { Avatar, Card } from '@/components/ui/primitives';
import { ExploreClient } from './ExploreClient';

import { TopBar } from '@/components/TopBar';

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

  const [page, people] = await Promise.all([
    getExploreFeed(userId, tag),
    q ? searchProfiles(q, userId) : Promise.resolve([]),
  ]);

  return (
    <>
      <TopBar title="Explore" />
      <main className="mx-auto w-full max-w-xl px-4 pb-8 pt-4">
      <h1 className="hidden font-display text-2xl text-ink sm:block">Explore</h1>

      <form action="/explore" className="mt-4 flex gap-2">
        <input
          name="q"
          defaultValue={q}
          placeholder="Find people by name or interest"
          className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-[16px] text-ink placeholder:text-muted focus:border-accent focus:outline-none"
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

      <div className="-mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-1">
        <Link
          href="/explore"
          className={`shrink-0 rounded-full border px-3 py-1.5 text-xs ${
            !tag ? 'border-accent bg-accent/10 text-ink' : 'border-line text-muted hover:text-ink'
          }`}
        >
          Everything
        </Link>
        {SUGGESTED_TAGS.map((t) => (
          <Link
            key={t}
            href={`/explore?tag=${encodeURIComponent(t)}`}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-xs ${
              tag === t ? 'border-accent bg-accent/10 text-ink' : 'border-line text-muted hover:text-ink'
            }`}
          >
            {t}
          </Link>
        ))}
      </div>

      <div className="mt-5">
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
