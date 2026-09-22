'use client';

import { useState } from 'react';
import type { PublicPost } from '@/lib/db/dto';
import { PostFeed } from '@/components/LoadMore';
import { ReportDialog } from '@/components/ReportDialog';
import { loadMoreFeedAction } from './actions';

export function FeedClient({
  initial,
  initialCursor,
  viewerId,
}: {
  initial: PublicPost[];
  initialCursor: string | null;
  viewerId: string;
}) {
  const [reporting, setReporting] = useState<string | null>(null);

  return (
    <>
      <PostFeed
        initial={initial}
        initialCursor={initialCursor}
        viewerId={viewerId}
        loadMore={async (cursor) => {
          const res = await loadMoreFeedAction(cursor);
          return res.ok ? res.data : { items: [], nextCursor: null };
        }}
        emptyTitle="Your feed is quiet"
        emptyBody="Follow a few people, or head to Explore and find someone whose taste you like."
        onOpenReport={setReporting}
      />

      {reporting && (
        <ReportDialog postId={reporting} subject="this post" onClose={() => setReporting(null)} />
      )}
    </>
  );
}
