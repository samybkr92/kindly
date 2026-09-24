import 'server-only';
import { ObjectId } from 'mongodb';
import { blocks, follows, profiles } from '../collections';
import { toProfileMini, encodeCursor, decodeCursor, type Page, type ProfileMini } from '../dto';
import { AuthzError, assertNotBlockedWith, blockedIdsFor, visibleAuthorFilter } from '@/lib/auth/guards';

/**
 * Follows and blocks.
 *
 * Follow counts are public. Block lists are private to the blocker — the
 * blocked person is never told, which is why every "is this blocked" decision
 * goes through blockedIdsFor() rather than a direct read.
 */

export async function isFollowing(viewerId: ObjectId, targetId: ObjectId): Promise<boolean> {
  const col = await follows();
  return Boolean(
    await col.findOne({ followerId: viewerId, followingId: targetId }, { projection: { _id: 1 } })
  );
}

export async function followUser(viewerId: ObjectId, targetId: ObjectId): Promise<void> {
  if (viewerId.equals(targetId)) {
    throw new AuthzError('You cannot follow yourself.', 400);
  }
  await assertNotBlockedWith(viewerId, targetId);

  const [fCol, pCol] = await Promise.all([follows(), profiles()]);
  const res = await fCol.updateOne(
    { followerId: viewerId, followingId: targetId },
    { $setOnInsert: { followerId: viewerId, followingId: targetId, createdAt: new Date() } },
    { upsert: true }
  );

  // Only move the counters when the edge is genuinely new, so a double tap
  // cannot inflate them.
  if (res.upsertedCount === 1) {
    await Promise.all([
      pCol.updateOne({ _id: viewerId }, { $inc: { followingCount: 1 } }),
      pCol.updateOne({ _id: targetId }, { $inc: { followerCount: 1 } }),
    ]);
  }
}

export async function unfollowUser(viewerId: ObjectId, targetId: ObjectId): Promise<void> {
  const [fCol, pCol] = await Promise.all([follows(), profiles()]);
  const res = await fCol.deleteOne({ followerId: viewerId, followingId: targetId });

  if (res.deletedCount === 1) {
    await Promise.all([
      pCol.updateOne({ _id: viewerId, followingCount: { $gt: 0 } }, { $inc: { followingCount: -1 } }),
      pCol.updateOne({ _id: targetId, followerCount: { $gt: 0 } }, { $inc: { followerCount: -1 } }),
    ]);
  }
}

/** Ids the viewer follows, plus the viewer — the feed's author set. */
export async function followingIds(viewerId: ObjectId): Promise<ObjectId[]> {
  const col = await follows();
  const rows = await col
    .find({ followerId: viewerId })
    .project<{ followingId: ObjectId }>({ followingId: 1 })
    .toArray();
  return [viewerId, ...rows.map((r) => r.followingId)];
}

async function listEdge(
  field: 'followerId' | 'followingId',
  match: 'followingId' | 'followerId',
  userId: ObjectId,
  viewerId: ObjectId | null,
  cursor: string | null,
  limit: number
): Promise<Page<ProfileMini>> {
  const [fCol, pCol] = await Promise.all([follows(), profiles()]);
  const after = cursor ? decodeCursor(cursor) : null;

  const rows = await fCol
    .find({
      [match]: userId,
      ...(after
        ? { $or: [{ createdAt: { $lt: after.date } }, { createdAt: after.date, _id: { $lt: after.id } }] }
        : {}),
    })
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit + 1)
    .toArray();

  const page = rows.slice(0, limit);
  const ids = page.map((r) => r[field] as ObjectId);

  const docs = await pCol
    // $and, not a spread: the block filter is on _id too and would replace
    // the id list, loading every profile in the database.
    .find({ $and: [{ _id: { $in: ids } }, await visibleAuthorFilter(viewerId, '_id')] })
    .toArray();
  const byId = new Map(docs.map((d) => [d._id.toHexString(), d]));

  const items = ids
    .map((id) => byId.get(id.toHexString()))
    .filter((d): d is NonNullable<typeof d> => Boolean(d))
    .map(toProfileMini);

  const last = page.at(-1);
  return {
    items,
    nextCursor: rows.length > limit && last ? encodeCursor(last.createdAt, last._id) : null,
  };
}

export const listFollowers = (userId: ObjectId, viewerId: ObjectId | null, cursor: string | null = null, limit = 30) =>
  listEdge('followerId', 'followingId', userId, viewerId, cursor, limit);

export const listFollowing = (userId: ObjectId, viewerId: ObjectId | null, cursor: string | null = null, limit = 30) =>
  listEdge('followingId', 'followerId', userId, viewerId, cursor, limit);

// ---------------------------------------------------------------------------
// Blocks
// ---------------------------------------------------------------------------

export async function blockUser(viewerId: ObjectId, targetId: ObjectId): Promise<void> {
  if (viewerId.equals(targetId)) {
    throw new AuthzError('You cannot block yourself.', 400);
  }

  const [bCol, fCol, pCol] = await Promise.all([blocks(), follows(), profiles()]);

  await bCol.updateOne(
    { blockerId: viewerId, blockedId: targetId },
    { $setOnInsert: { blockerId: viewerId, blockedId: targetId, createdAt: new Date() } },
    { upsert: true }
  );

  // Blocking severs the relationship both ways. Without this a block would
  // hide content while quietly leaving the follow edges in place, and
  // unblocking would restore a following the user thought was gone.
  const existing = await fCol
    .find({
      $or: [
        { followerId: viewerId, followingId: targetId },
        { followerId: targetId, followingId: viewerId },
      ],
    })
    .toArray();

  if (existing.length) {
    await fCol.deleteMany({ _id: { $in: existing.map((e) => e._id) } });
    for (const edge of existing) {
      await Promise.all([
        pCol.updateOne({ _id: edge.followerId, followingCount: { $gt: 0 } }, { $inc: { followingCount: -1 } }),
        pCol.updateOne({ _id: edge.followingId, followerCount: { $gt: 0 } }, { $inc: { followerCount: -1 } }),
      ]);
    }
  }
}

export async function unblockUser(viewerId: ObjectId, targetId: ObjectId): Promise<void> {
  const col = await blocks();
  await col.deleteOne({ blockerId: viewerId, blockedId: targetId });
}

/** Only the blocker's own list — mirrors blocks_select_own. */
export async function listBlocked(viewerId: ObjectId): Promise<ProfileMini[]> {
  const [bCol, pCol] = await Promise.all([blocks(), profiles()]);
  const rows = await bCol.find({ blockerId: viewerId }).sort({ createdAt: -1 }).toArray();
  if (!rows.length) return [];
  const docs = await pCol.find({ _id: { $in: rows.map((r) => r.blockedId) } }).toArray();
  return docs.map(toProfileMini);
}

export { blockedIdsFor };
