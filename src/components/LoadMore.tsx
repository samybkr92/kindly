'use client';

import { useState, useTransition } from 'react';
import type { PublicPost } from '@/lib/db/dto';
import { PostCard } from './PostCard';
import { PinTile, PostTile } from './PostTiles';
import { Button, Empty } from './ui/primitives';

/**
 * Paginated list with an explicit "load more".
 *
 * There is no IntersectionObserver here on purpose. An endless feed that
 * refills itself is the exact behaviour Kindly exists to avoid; making the
 * next page a deliberate tap is the feature.
 */
export function PostFeed({
  initial,
  initialCursor,
  viewerId,
  loadMore,
  emptyTitle = 'Nothing here yet',
  emptyBody,
  layout = 'list',
  onOpenReport,
}: {
  initial: PublicPost[];
  initialCursor: string | null;
  viewerId: string | null;
  loadMore: (cursor: string) => Promise<{ items: PublicPost[]; nextCursor: string | null }>;
  emptyTitle?: string;
  emptyBody?: string;
  /** list: full cards (feed). grid: square tiles (profile). masonry: pins (explore). */
  layout?: 'list' | 'grid' | 'masonry';
  onOpenReport?: (postId: string) => void;
}) {
  const [items, setItems] = useState(initial);
  const [cursor, setCursor] = useState(initialCursor);
  const [pending, startTransition] = useTransition();

  if (items.length === 0) return <Empty title={emptyTitle} body={emptyBody} />;

  return (
    <div className="flex flex-col gap-5">
      {layout === 'grid' ? (
        <div className="grid grid-cols-3 gap-1.5 lg:grid-cols-4 lg:gap-2">
          {items.map((p) => <PostTile key={p.id} post={p} />)}
        </div>
      ) : layout === 'masonry' ? (
        // CSS columns: each pin keeps its own height, Pinterest-style, with
        // no layout script and no measuring.
        <div className="columns-1 gap-4 sm:columns-2 sm:gap-5 lg:columns-2 xl:columns-3">
          {items.map((p) => <PinTile key={p.id} post={p} />)}
        </div>
      ) : (
        items.map((p) => (
          <PostCard key={`${p.id}-${p.repostedBy?.id ?? ''}`} post={p} viewerId={viewerId} onOpenReport={onOpenReport} />
        ))
      )}

      {cursor ? (
        <Button
          variant="ghost"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const page = await loadMore(cursor);
              setItems((prev) => [...prev, ...page.items]);
              setCursor(page.nextCursor);
            })
          }
        >
          {pending ? 'Loading…' : 'Load more'}
        </Button>
      ) : (
        <p className="py-6 text-center text-xs text-muted">
          That&rsquo;s everything. Go and do something else.
        </p>
      )}
    </div>
  );
}
