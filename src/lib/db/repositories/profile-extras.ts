import 'server-only';
import { ObjectId } from 'mongodb';
import { posts, profiles } from '../collections';
import { toProfileMini, type ProfileMini } from '../dto';
import { AuthzError, blockedIdsFor, visibleAuthorFilter } from '@/lib/auth/guards';
import { followingIds } from './social';
import { NOTE_MAX, OPEN_TO_MAX, PINNED_MAX, type OpenTo } from '@/lib/validation/schemas';

/**
 * Small, personal things on a profile, each borrowed and bent to fit kindly:
 *  - Open to   (LinkedIn's "open to work", pointed at a life, not a job)
 *  - Notes     (Instagram's one-liners over your photo in the inbox)
 *  - Pins      (Instagram/LinkedIn featured: three posts that say "me")
 */

const NOTE_LIFETIME_MS = 24 * 60 * 60 * 1000;

// ---- Open to --------------------------------------------------------------

export async function setOpenTo(userId: ObjectId, values: OpenTo[]): Promise<void> {
  const col = await profiles();
  const unique = [...new Set(values)].slice(0, OPEN_TO_MAX);
  await col.updateOne(
    { _id: userId },
    unique.length
      ? { $set: { openTo: unique, updatedAt: new Date() } }
      : { $unset: { openTo: '' }, $set: { updatedAt: new Date() } }
  );
}

/** People open to something, most recently active first. Block-filtered. */
export async function peopleOpenTo(
  value: OpenTo,
  viewerId: ObjectId | null,
  limit = 24
): Promise<(ProfileMini & { openTo: OpenTo[] })[]> {
  const col = await profiles();
  const docs = await col
    .find({ openTo: value, ...(await visibleAuthorFilter(viewerId, '_id')) })
    .sort({ updatedAt: -1 })
    .limit(limit)
    .toArray();
  return docs.map((d) => ({ ...toProfileMini(d), openTo: d.openTo ?? [] }));
}

// ---- Notes ----------------------------------------------------------------

export async function setNote(userId: ObjectId, text: string | null): Promise<void> {
  const col = await profiles();
  const clean = text?.trim().slice(0, NOTE_MAX) ?? '';
  await col.updateOne(
    { _id: userId },
    clean
      ? { $set: { note: { text: clean, expiresAt: new Date(Date.now() + NOTE_LIFETIME_MS) } } }
      : { $unset: { note: '' } }
  );
}

export interface PublicNote {
  author: ProfileMini;
  text: string;
  mine: boolean;
}

/** Live notes from people the viewer follows, their own first. */
export async function listNotes(viewerId: ObjectId): Promise<PublicNote[]> {
  const [col, following, blocked] = await Promise.all([
    profiles(),
    followingIds(viewerId),
    blockedIdsFor(viewerId),
  ]);
  const blockedSet = new Set(blocked.map((b) => b.toHexString()));
  const ids = [viewerId, ...following].filter((id) => !blockedSet.has(id.toHexString()));
  const docs = await col
    .find({ _id: { $in: ids }, 'note.expiresAt': { $gt: new Date() } })
    .limit(40)
    .toArray();
  return docs
    .flatMap((d) =>
      d.note ? [{ author: toProfileMini(d), text: d.note.text, mine: d._id.equals(viewerId), at: d.note.expiresAt }] : []
    )
    .sort((a, b) => Number(b.mine) - Number(a.mine) || b.at.getTime() - a.at.getTime())
    .map(({ author, text, mine }) => ({ author, text, mine }));
}

// ---- Pins -----------------------------------------------------------------

/** Pins a post to the top of its author's profile, or unpins it. Returns the new state. */
export async function togglePin(userId: ObjectId, postId: ObjectId): Promise<boolean> {
  const [pCol, postCol] = await Promise.all([profiles(), posts()]);
  const post = await postCol.findOne({ _id: postId }, { projection: { authorId: 1 } });
  if (!post) throw new AuthzError('Post not found.', 404);
  if (!post.authorId.equals(userId)) throw new AuthzError('You can only pin your own posts.', 403);

  const me = await pCol.findOne({ _id: userId }, { projection: { pinnedPostIds: 1 } });
  const pinned = me?.pinnedPostIds ?? [];
  if (pinned.some((id) => id.equals(postId))) {
    await pCol.updateOne({ _id: userId }, { $pull: { pinnedPostIds: postId } });
    return false;
  }
  if (pinned.length >= PINNED_MAX) {
    throw new AuthzError(`You can pin up to ${PINNED_MAX} posts. Unpin one first.`, 400);
  }
  await pCol.updateOne({ _id: userId }, { $push: { pinnedPostIds: postId } });
  return true;
}
