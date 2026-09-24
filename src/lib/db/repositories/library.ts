import 'server-only';
import type { ObjectId } from 'mongodb';
import { boardPosts, likes, posts } from '../collections';
import type { PublicPost } from '../dto';
import { visibleAuthorFilter } from '@/lib/auth/guards';
import { hydrate } from './posts';

/**
 * Your library: everything you saved (across all your boards) and every post
 * you liked, newest first. Posts you can no longer see — deleted, blocked,
 * or from an account that went private — drop out on their own.
 */

async function inOrder(ids: ObjectId[], viewerId: ObjectId): Promise<PublicPost[]> {
  if (!ids.length) return [];
  const col = await posts();
  const docs = await col.find({ $and: [{ _id: { $in: ids } }, await visibleAuthorFilter(viewerId)] }).toArray();
  const byId = new Map(docs.map((d) => [d._id.toHexString(), d]));
  return hydrate(
    ids.flatMap((id) => byId.get(id.toHexString()) ?? []),
    viewerId
  );
}

/** Saved posts, all boards together (or one board), each post once. */
export async function listSaved(ownerId: ObjectId, boardId: ObjectId | null, limit = 90): Promise<PublicPost[]> {
  const col = await boardPosts();
  const rows = await col
    .find({ ownerId, ...(boardId ? { boardId } : {}) })
    .sort({ addedAt: -1 })
    .limit(limit * 2)
    .project<{ postId: ObjectId }>({ postId: 1 })
    .toArray();
  const seen = new Set<string>();
  const ids = rows
    .filter((r) => {
      const k = r.postId.toHexString();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, limit)
    .map((r) => r.postId);
  return inOrder(ids, ownerId);
}

/** Posts you liked, most recent like first. */
export async function listLiked(userId: ObjectId, limit = 90): Promise<PublicPost[]> {
  const col = await likes();
  const rows = await col
    .find({ userId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .project<{ postId: ObjectId }>({ postId: 1 })
    .toArray();
  return inOrder(rows.map((r) => r.postId), userId);
}
