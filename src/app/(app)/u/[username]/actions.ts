'use server';

import { getSessionUserId } from '@/lib/auth/session';
import { getUserPosts } from '@/lib/db/repositories/posts';
import { toObjectId, type Page, type PublicPost } from '@/lib/db/dto';
import { guarded, ok, fail, type ActionResult } from '@/app/actions/_result';

export async function loadMoreUserPostsAction(
  profileId: string,
  cursor: string
): Promise<ActionResult<Page<PublicPost>>> {
  return guarded(async () => {
    const viewerId = await getSessionUserId();
    const authorId = toObjectId(profileId);
    if (!authorId) return fail('Not found.');
    return ok(await getUserPosts(authorId, viewerId, cursor));
  });
}
