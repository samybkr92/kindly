'use client';

import { useState } from 'react';
import type { PublicPost } from '@/lib/db/dto';
import { PostFeed } from '@/components/LoadMore';
import { ReportDialog } from '@/components/ReportDialog';
import { loadMoreExploreAction } from './actions';

export function ExploreClient({
  initial, initialCursor, viewerId, tag,
}: {
  initial: PublicPost[];
  initialCursor: string | null;
  viewerId: string | null;
  tag: string | null;
}) {
  const [reporting, setReporting] = useState<string | null>(null);

  return (
    <>
      <PostFeed
        initial={initial}
        initialCursor={initialCursor}
        viewerId={viewerId}
        loadMore={async (cursor) => {
          const res = await loadMoreExploreAction(cursor, tag);
          return res.ok ? res.data : { items: [], nextCursor: null };
        }}
        emptyTitle={tag ? `Nothing tagged ${tag} yet` : 'Nothing here yet'}
        emptyBody="Be the first to post something."
        onOpenReport={setReporting}
        layout="masonry"
      />
      {reporting && (
        <ReportDialog postId={reporting} subject="this post" onClose={() => setReporting(null)} />
      )}
    </>
  );
}
