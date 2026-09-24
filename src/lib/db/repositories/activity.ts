import 'server-only';
import { ObjectId } from 'mongodb';
import { comments, follows, kindWords, likes, posts, profiles, reposts } from '../collections';
import { toProfileMini, type ProfileMini } from '../dto';
import { blockedIdsFor } from '@/lib/auth/guards';

export type ActivityKind = 'like' | 'comment' | 'repost' | 'follow' | 'kindword';

export interface ActivityItem {
  id: string;
  kind: ActivityKind;
  actor: ProfileMini;
  at: string;
  /** The post it happened on (likes, comments, reposts). */
  post: { id: string; mediaUrl: string } | null;
  /** A comment's text, or a kind word's. */
  text: string | null;
  /** For kind words: its id and whether it is waiting for approval. */
  kindWord: { id: string; status: 'pending' | 'shown' | 'hidden' } | null;
}

/** The viewer's own recent posts — what likes, reposts and comments land on. */
async function ownPosts(userId: ObjectId) {
  const col = await posts();
  return col
    .find({ authorId: userId })
    .project<{ _id: ObjectId; mediaUrl: string }>({ _id: 1, mediaUrl: 1 })
    .sort({ createdAt: -1 })
    .limit(500)
    .toArray();
}

/**
 * What other people did to the viewer's things: liked, commented on or
 * reposted a post, or followed them. Derived from the edges themselves rather
 * than a notifications table, so it can never drift from what really
 * happened — undo a like and it disappears from here too. Blocked accounts
 * (either direction) and the viewer's own actions are left out.
 */
export async function listActivity(userId: ObjectId, limit = 40): Promise<ActivityItem[]> {
  const [likeCol, repostCol, commentCol, followCol, pCol, kwCol] = await Promise.all([
    likes(), reposts(), comments(), follows(), profiles(), kindWords(),
  ]);
  const [mine, blocked] = await Promise.all([ownPosts(userId), blockedIdsFor(userId)]);
  const others = { $nin: [userId, ...blocked] };
  const postIds = mine.map((p) => p._id);

  const [ls, rs, cs, fs, ks] = await Promise.all([
    postIds.length
      ? likeCol.find({ postId: { $in: postIds }, userId: others }).sort({ createdAt: -1 }).limit(limit).toArray()
      : [],
    postIds.length
      ? repostCol.find({ postId: { $in: postIds }, userId: others }).sort({ createdAt: -1 }).limit(limit).toArray()
      : [],
    commentCol.find({ postAuthorId: userId, authorId: others }).sort({ createdAt: -1 }).limit(limit).toArray(),
    followCol.find({ followingId: userId, followerId: others }).sort({ createdAt: -1 }).limit(limit).toArray(),
    kwCol.find({ toId: userId, fromId: others }).sort({ updatedAt: -1 }).limit(limit).toArray(),
  ]);

  type Raw = {
    id: ObjectId; kind: ActivityKind; actor: ObjectId; at: Date; post: ObjectId | null; text: string | null;
    kindWord?: { id: string; status: 'pending' | 'shown' | 'hidden' };
  };
  const raw: Raw[] = [
    ...ls.map((l) => ({ id: l._id, kind: 'like' as const, actor: l.userId, at: l.createdAt, post: l.postId, text: null })),
    ...rs.map((r) => ({ id: r._id, kind: 'repost' as const, actor: r.userId, at: r.createdAt, post: r.postId, text: null })),
    ...cs.map((c) => ({ id: c._id, kind: 'comment' as const, actor: c.authorId, at: c.createdAt, post: c.postId, text: c.content })),
    ...fs.map((f) => ({ id: f._id, kind: 'follow' as const, actor: f.followerId, at: f.createdAt, post: null, text: null })),
    ...ks.map((k) => ({
      id: k._id, kind: 'kindword' as const, actor: k.fromId, at: k.updatedAt, post: null, text: k.text,
      kindWord: { id: k._id.toHexString(), status: k.status },
    })),
  ]
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, limit);

  const actorIds = [...new Set(raw.map((r) => r.actor.toHexString()))].map((h) => new ObjectId(h));
  const actors = await pCol.find({ _id: { $in: actorIds } }).toArray();
  const actorById = new Map(actors.map((a) => [a._id.toHexString(), toProfileMini(a)]));
  const postById = new Map(mine.map((p) => [p._id.toHexString(), p]));

  return raw.flatMap((r) => {
    const actor = actorById.get(r.actor.toHexString());
    if (!actor) return [];
    const post = r.post ? postById.get(r.post.toHexString()) : undefined;
    return [{
      id: r.id.toHexString(),
      kind: r.kind,
      actor,
      at: r.at.toISOString(),
      post: post ? { id: post._id.toHexString(), mediaUrl: post.mediaUrl } : null,
      text: r.text,
      kindWord: r.kindWord ?? null,
    }];
  });
}

/** When the viewer last opened Activity (null: never). */
export async function activitySeenAt(userId: ObjectId): Promise<Date | null> {
  const col = await profiles();
  const doc = await col.findOne({ _id: userId }, { projection: { activitySeenAt: 1 } });
  return doc?.activitySeenAt ?? null;
}

/**
 * Whether anything new has happened since Activity was last opened — the dot
 * on the heart. One indexed probe per source, each stopping at the first hit.
 */
export async function hasUnseenActivity(userId: ObjectId): Promise<boolean> {
  const since = (await activitySeenAt(userId)) ?? new Date(0);
  const [likeCol, repostCol, commentCol, followCol, kwCol] = await Promise.all([
    likes(), reposts(), comments(), follows(), kindWords(),
  ]);
  const blocked = await blockedIdsFor(userId);
  const others = { $nin: [userId, ...blocked] };
  const newer = { $gt: since };

  const probes: Promise<unknown>[] = [
    commentCol.findOne({ postAuthorId: userId, authorId: others, createdAt: newer }, { projection: { _id: 1 } }),
    followCol.findOne({ followingId: userId, followerId: others, createdAt: newer }, { projection: { _id: 1 } }),
    kwCol.findOne({ toId: userId, fromId: others, updatedAt: newer }, { projection: { _id: 1 } }),
  ];
  const mine = await ownPosts(userId);
  if (mine.length) {
    const postIds = mine.map((p) => p._id);
    probes.push(
      likeCol.findOne({ postId: { $in: postIds }, userId: others, createdAt: newer }, { projection: { _id: 1 } }),
      repostCol.findOne({ postId: { $in: postIds }, userId: others, createdAt: newer }, { projection: { _id: 1 } }),
    );
  }
  return (await Promise.all(probes)).some(Boolean);
}

export async function markActivitySeen(userId: ObjectId): Promise<void> {
  const col = await profiles();
  await col.updateOne({ _id: userId }, { $set: { activitySeenAt: new Date() } });
}
