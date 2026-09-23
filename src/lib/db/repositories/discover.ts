import 'server-only';
import { ObjectId } from 'mongodb';
import { follows, posts, profiles } from '../collections';
import { toProfileMini, type ProfileMini } from '../dto';
import { visibleAuthorFilter } from '@/lib/auth/guards';
import type { ProfileDoc } from '../types';

export interface Suggestion extends ProfileMini {
  /** Why this person is suggested, in a few words. */
  reason: string;
}

/**
 * People the viewer might want to follow: not themselves, not already
 * followed, not blocked either way — ranked by interests in common, then by
 * how many people already follow them.
 */
export async function suggestProfiles(viewerId: ObjectId, limit = 6): Promise<Suggestion[]> {
  const [pCol, fCol] = await Promise.all([profiles(), follows()]);
  const [me, followed, visible] = await Promise.all([
    pCol.findOne({ _id: viewerId }, { projection: { tags: 1 } }),
    fCol.find({ followerId: viewerId }).project<{ followingId: ObjectId }>({ followingId: 1 }).toArray(),
    visibleAuthorFilter(viewerId, '_id'),
  ]);
  const mine = me?.tags ?? [];

  const docs = await pCol
    .aggregate<ProfileDoc & { shared: string[] }>([
      { $match: { $and: [{ _id: { $nin: [viewerId, ...followed.map((f) => f.followingId)] } }, visible] } },
      { $addFields: { shared: { $setIntersection: ['$tags', mine] } } },
      { $addFields: { sharedCount: { $size: '$shared' } } },
      { $sort: { sharedCount: -1, followerCount: -1, createdAt: -1 } },
      { $limit: limit },
    ])
    .toArray();

  return docs.map((d) => ({
    ...toProfileMini(d),
    reason: d.shared.length
      ? `Into ${d.shared.slice(0, 2).join(' & ')}`
      : d.followerCount > 0
        ? `${d.followerCount} follower${d.followerCount === 1 ? '' : 's'}`
        : 'New to kindly',
  }));
}

/**
 * The tags people are posting under most in the last 30 days — all-time when
 * the month has been quiet, so the list never comes up empty on a young site.
 */
export async function trendingTags(limit = 10): Promise<{ tag: string; count: number }[]> {
  const col = await posts();
  const run = (match: Record<string, unknown>) =>
    col
      .aggregate<{ _id: string; count: number }>([
        { $match: match },
        { $unwind: '$tags' },
        { $group: { _id: '$tags', count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } },
        { $limit: limit },
      ])
      .toArray();

  let rows = await run({ createdAt: { $gte: new Date(Date.now() - 30 * 864e5) } });
  if (rows.length < 3) rows = await run({});
  return rows.map((r) => ({ tag: r._id, count: r.count }));
}

/** Which of `ids` the viewer follows — one query for a whole list of people. */
export async function followingSet(viewerId: ObjectId | null, ids: string[]): Promise<Set<string>> {
  if (!viewerId || ids.length === 0) return new Set();
  const col = await follows();
  const rows = await col
    .find({ followerId: viewerId, followingId: { $in: ids.map((id) => new ObjectId(id)) } })
    .project<{ followingId: ObjectId }>({ followingId: 1 })
    .toArray();
  return new Set(rows.map((r) => r.followingId.toHexString()));
}
