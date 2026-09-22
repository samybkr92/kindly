'use server';

import { getSessionUserId } from '@/lib/auth/session';
import { getExploreFeed } from '@/lib/db/repositories/posts';
import { guarded, ok, type ActionResult } from '@/app/actions/_result';
import type { Page, PublicPost } from '@/lib/db/dto';

export async function loadMoreExploreAction(
  cursor: string,
  tag: string | null
): Promise<ActionResult<Page<PublicPost>>> {
  return guarded(async () => {
    const userId = await getSessionUserId();
    return ok(await getExploreFeed(userId, tag, cursor));
  });
}
