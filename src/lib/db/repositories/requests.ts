import 'server-only';
import { ObjectId } from 'mongodb';
import { followRequests, follows, profiles } from '../collections';
import { toProfileMini, type ProfileMini } from '../dto';
import { AuthzError, assertNotBlockedWith, blockedIdsFor } from '@/lib/auth/guards';
import { followUser } from './social';

/**
 * Follow requests — how a private account lets people in.
 *
 * Following a public account is immediate. Following a private one leaves a
 * request the owner approves (it becomes a real follow, counters and all) or
 * deletes. Going public approves everything still waiting.
 */

export type FollowState = 'none' | 'requested' | 'following';

export async function followState(viewerId: ObjectId, targetId: ObjectId): Promise<FollowState> {
  const [fCol, rCol] = await Promise.all([follows(), followRequests()]);
  const [edge, req] = await Promise.all([
    fCol.findOne({ followerId: viewerId, followingId: targetId }, { projection: { _id: 1 } }),
    rCol.findOne({ fromId: viewerId, toId: targetId }, { projection: { _id: 1 } }),
  ]);
  return edge ? 'following' : req ? 'requested' : 'none';
}

/** Follows a public account, or asks to follow a private one. */
export async function followOrRequest(viewerId: ObjectId, targetId: ObjectId): Promise<FollowState> {
  if (viewerId.equals(targetId)) throw new AuthzError('You cannot follow yourself.', 400);
  await assertNotBlockedWith(viewerId, targetId);
  const pCol = await profiles();
  const target = await pCol.findOne({ _id: targetId }, { projection: { isPrivate: 1 } });
  if (!target) throw new AuthzError('User not found.', 404);

  if (!target.isPrivate) {
    await followUser(viewerId, targetId);
    return 'following';
  }
  const fCol = await follows();
  if (await fCol.findOne({ followerId: viewerId, followingId: targetId }, { projection: { _id: 1 } })) {
    return 'following';
  }
  const rCol = await followRequests();
  await rCol.updateOne(
    { fromId: viewerId, toId: targetId },
    { $setOnInsert: { _id: new ObjectId(), fromId: viewerId, toId: targetId, createdAt: new Date() } },
    { upsert: true }
  );
  return 'requested';
}

export async function cancelFollowRequest(viewerId: ObjectId, targetId: ObjectId): Promise<void> {
  const rCol = await followRequests();
  await rCol.deleteOne({ fromId: viewerId, toId: targetId });
}

export interface PublicRequest {
  from: ProfileMini;
  at: string;
}

export async function listFollowRequests(ownerId: ObjectId, limit = 100): Promise<PublicRequest[]> {
  const [rCol, pCol] = await Promise.all([followRequests(), profiles()]);
  const blocked = await blockedIdsFor(ownerId);
  const rows = await rCol
    .find({ toId: ownerId, ...(blocked.length ? { fromId: { $nin: blocked } } : {}) })
    .sort({ createdAt: -1 })
    .limit(limit)
    .toArray();
  if (!rows.length) return [];
  const people = await pCol.find({ _id: { $in: rows.map((r) => r.fromId) } }).toArray();
  const byId = new Map(people.map((p) => [p._id.toHexString(), p]));
  return rows.flatMap((r) => {
    const p = byId.get(r.fromId.toHexString());
    return p ? [{ from: toProfileMini(p), at: r.createdAt.toISOString() }] : [];
  });
}

export async function countFollowRequests(ownerId: ObjectId): Promise<number> {
  const rCol = await followRequests();
  return rCol.countDocuments({ toId: ownerId });
}

/** Approve: the request becomes a follow. */
export async function approveFollowRequest(ownerId: ObjectId, fromId: ObjectId): Promise<void> {
  const rCol = await followRequests();
  const res = await rCol.deleteOne({ fromId, toId: ownerId });
  if (res.deletedCount === 0) throw new AuthzError('That request is gone.', 404);
  await followUser(fromId, ownerId);
}

export async function declineFollowRequest(ownerId: ObjectId, fromId: ObjectId): Promise<void> {
  const rCol = await followRequests();
  await rCol.deleteOne({ fromId, toId: ownerId });
}

/** Going public: everyone still waiting is let in. */
export async function approveAllRequests(ownerId: ObjectId): Promise<void> {
  const rCol = await followRequests();
  const rows = await rCol.find({ toId: ownerId }).toArray();
  for (const r of rows) {
    await rCol.deleteOne({ _id: r._id });
    await followUser(r.fromId, ownerId).catch(() => undefined);
  }
}

/** Remove someone from your followers (their follow is undone; they can ask again). */
export async function removeFollower(ownerId: ObjectId, followerId: ObjectId): Promise<void> {
  const [fCol, pCol] = await Promise.all([follows(), profiles()]);
  const res = await fCol.deleteOne({ followerId, followingId: ownerId });
  if (res.deletedCount === 1) {
    await Promise.all([
      pCol.updateOne({ _id: followerId, followingCount: { $gt: 0 } }, { $inc: { followingCount: -1 } }),
      pCol.updateOne({ _id: ownerId, followerCount: { $gt: 0 } }, { $inc: { followerCount: -1 } }),
    ]);
  }
}
