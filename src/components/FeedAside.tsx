import Link from 'next/link';
import type { ObjectId } from 'mongodb';
import { suggestProfiles, trendingTags } from '@/lib/db/repositories/discover';
import { FollowButton } from './FollowButton';
import { Avatar } from './ui/primitives';

/**
 * The right-hand column on wide screens: people to follow, what's trending,
 * and the small print. Hidden below xl, where the feed column has the width
 * to itself.
 */
export async function FeedAside({ viewerId }: { viewerId: ObjectId }) {
  const [people, tags] = await Promise.all([suggestProfiles(viewerId, 5), trendingTags(10)]);

  return (
    <aside className="hidden w-[280px] shrink-0 xl:block">
      <div className="sticky top-28 flex flex-col gap-4 pt-1">
        {people.length > 0 && (
          <section className="k-card !rounded-[26px] p-4">
            <div className="flex items-baseline justify-between">
              <h2 className="text-[15px] font-bold text-ink">Suggested for you</h2>
              <Link href="/explore" className="text-xs font-semibold text-muted hover:text-ink">See all</Link>
            </div>
            <ul className="mt-2 flex flex-col">
              {people.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2">
                  <Link href={`/u/${p.username}`} className="flex min-w-0 flex-1 items-center gap-3">
                    <Avatar src={p.avatarUrl} name={p.displayName} size={40} />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-ink">{p.displayName}</span>
                      <span className="block truncate text-xs text-muted">{p.reason}</span>
                    </span>
                  </Link>
                  <FollowButton targetId={p.id} initialFollowing={false} size="sm" />
                </li>
              ))}
            </ul>
          </section>
        )}

        {tags.length > 0 && (
          <section className="k-card !rounded-[26px] p-4">
            <h2 className="text-[15px] font-bold text-ink">Trending</h2>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {tags.map((t) => (
                <Link
                  key={t.tag}
                  href={`/explore?tag=${encodeURIComponent(t.tag)}`}
                  className="rounded-full bg-ink/[0.07] px-3 py-1.5 text-xs font-medium text-ink/85 transition-colors hover:bg-ink/[0.12]"
                >
                  #{t.tag} <span className="text-muted">{t.count}</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        <p className="px-2 text-[11px] leading-relaxed text-muted">
          <Link href="/privacy" className="hover:underline">Privacy</Link> · Press{' '}
          <kbd className="rounded bg-ink/10 px-1 font-sans">?</kbd> for shortcuts · © {new Date().getFullYear()} kindly
        </p>
      </div>
    </aside>
  );
}
