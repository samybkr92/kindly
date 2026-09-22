'use server';

import { requireUserId } from '@/lib/auth/guards';
import { followingIds } from '@/lib/db/repositories/social';
import { getFeed } from '@/lib/db/repositories/posts';
import { guarded, ok, type ActionResult } from '@/app/actions/_result';
import type { Page, PublicPost } from '@/lib/db/dto';

export async function loadMoreFeedAction(cursor: string): Promise<ActionResult<Page<PublicPost>>> {
  return guarded(async () => {
    const userId = await requireUserId();
    const authorIds = await followingIds(userId);
    return ok(await getFeed(userId, authorIds, cursor));
  });
}
