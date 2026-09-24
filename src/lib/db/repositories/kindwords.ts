import 'server-only';
import { ObjectId } from 'mongodb';
import { follows, kindWords, profiles } from '../collections';
import { toProfileMini, type PublicKindWord } from '../dto';
import type { KindWordDoc } from '../types';
import { AuthzError, assertNotBlockedWith, blockedIdsFor, canSeeContentOf } from '@/lib/auth/guards';
import type { KindWordStatus } from '@/lib/validation/schemas';

/**
 * Kind words — LinkedIn's recommendations, made about a person instead of a
 * worker: a few lines a friend writes about you.
 *
 * Kindness needs consent on both sides, so:
 *  - only people who follow EACH OTHER can write one (friends, not strangers);
 *  - nothing is public until the person it is about approves it;
 *  - they can hide it again at any time, and the writer can take it back;
 *  - a block, either way, removes it from view.
 */

async function mutual(a: ObjectId, b: ObjectId): Promise<boolean> {
  const col = await follows();
  const n = await col.countDocuments({
    $or: [{ followerId: a, followingId: b }, { followerId: b, followingId: a }],
  });
  return n === 2;
}

/** Whether `fromId` may write a kind word for `toId` (and their current one, if any). */
export async function kindWordAccess(
  fromId: ObjectId,
  toId: ObjectId
): Promise<{ allowed: boolean; existing: string | null }> {
  if (fromId.equals(toId)) return { allowed: false, existing: null };
  const [allowed, col] = await Promise.all([mutual(fromId, toId), kindWords()]);
  if (!allowed) return { allowed: false, existing: null };
  const doc = await col.findOne({ toId, fromId }, { projection: { text: 1 } });
  return { allowed: true, existing: doc?.text ?? null };
}

/** Writes (or rewrites) a kind word. A rewrite goes back to awaiting approval. */
export async function writeKindWord(fromId: ObjectId, toId: ObjectId, text: string): Promise<void> {
  if (fromId.equals(toId)) throw new AuthzError('Kind words are for other people.', 400);
  await assertNotBlockedWith(fromId, toId);
  if (!(await mutual(fromId, toId))) {
    throw new AuthzError('Kind words come from friends — you need to follow each other.', 403);
  }
  const col = await kindWords();
  const now = new Date();
  await col.updateOne(
    { toId, fromId },
    {
      $set: { text, status: 'pending', updatedAt: now },
      $setOnInsert: { _id: new ObjectId(), toId, fromId, createdAt: now },
    },
    { upsert: true }
  );
}

/**
 * Kind words on a profile. Everyone sees the approved ones; the owner also
 * sees what is waiting for them (and what they hid), to decide on it.
 */
export async function listKindWords(toId: ObjectId, viewerId: ObjectId | null): Promise<PublicKindWord[]> {
  const isOwner = Boolean(viewerId?.equals(toId));
  // A private account's kind words are for its followers, like its posts.
  if (!isOwner && !(await canSeeContentOf(viewerId, toId))) return [];
  const [col, pCol] = await Promise.all([kindWords(), profiles()]);
  const hidden = [
    ...(viewerId ? await blockedIdsFor(viewerId) : []),
    ...(isOwner ? [] : await blockedIdsFor(toId)),
  ];

  const docs = await col
    .find({
      toId,
      status: isOwner ? { $in: ['pending', 'shown', 'hidden'] } : 'shown',
      ...(hidden.length ? { fromId: { $nin: hidden } } : {}),
    })
    .sort({ updatedAt: -1 })
    .limit(60)
    .toArray();
  if (!docs.length) return [];

  const writers = await pCol.find({ _id: { $in: docs.map((d) => d.fromId) } }).toArray();
  const byId = new Map(writers.map((w) => [w._id.toHexString(), w]));
  // Waiting ones first for the owner, then newest.
  const rank: Record<KindWordStatus, number> = { pending: 0, shown: 1, hidden: 2 };
  return docs
    .sort((a, b) => rank[a.status] - rank[b.status] || b.updatedAt.getTime() - a.updatedAt.getTime())
    .flatMap((d) => {
      const w = byId.get(d.fromId.toHexString());
      if (!w) return [];
      return [{
        id: d._id.toHexString(),
        from: toProfileMini(w),
        text: d.text,
        status: d.status,
        updatedAt: d.updatedAt.toISOString(),
      }];
    });
}

async function findKindWord(id: ObjectId): Promise<KindWordDoc> {
  const col = await kindWords();
  const doc = await col.findOne({ _id: id });
  if (!doc) throw new AuthzError('That kind word is gone.', 404);
  return doc;
}

/** The person it is about approves (shown) or hides it. */
export async function setKindWordStatus(
  id: ObjectId,
  ownerId: ObjectId,
  status: 'shown' | 'hidden'
): Promise<void> {
  const doc = await findKindWord(id);
  if (!doc.toId.equals(ownerId)) throw new AuthzError('Only the person it is about can do that.', 403);
  const col = await kindWords();
  await col.updateOne({ _id: id }, { $set: { status, updatedAt: new Date() } });
}

/** Either side can remove it: the writer takes it back, or the recipient declines it. */
export async function deleteKindWord(id: ObjectId, viewerId: ObjectId): Promise<void> {
  const doc = await findKindWord(id);
  if (!doc.toId.equals(viewerId) && !doc.fromId.equals(viewerId)) {
    throw new AuthzError('That kind word is not yours.', 403);
  }
  const col = await kindWords();
  await col.deleteOne({ _id: id });
}

/** For Activity: kind words written for the viewer, newest first. */
export async function kindWordsReceived(toId: ObjectId, blocked: ObjectId[], limit: number) {
  const col = await kindWords();
  return col
    .find({ toId, ...(blocked.length ? { fromId: { $nin: blocked } } : {}) })
    .sort({ updatedAt: -1 })
    .limit(limit)
    .toArray();
}
