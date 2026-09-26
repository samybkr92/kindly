import 'server-only';
import type { Song } from '@/lib/music/types';
import { ObjectId } from 'mongodb';
import { comments, follows, likes, posts, profiles, reposts } from '../collections';
import {
  decodeCursor, encodeCursor, toPublicComment, toPublicPost,
  type Page, type PublicComment, type PublicPost,
} from '../dto';
import {
  AuthzError, assertCanSeeAuthor, assertOwner, blockedIdsFor, privateHiddenFor, visibleAuthorFilter,
} from '@/lib/auth/guards';
import type { MediaItem, PostDoc, ProfileDoc } from '../types';
import type { MediaOverlay } from '@/lib/media/overlays';

/**
 * Posts, likes, reposts and comments.
 *
 * Likes and reposts are PUBLIC in Kindly, so their counts live denormalised on
 * the post document and every read returns them. Counters only move when the
 * underlying edge actually changes state, so a double tap cannot inflate them.
 */

const MAX_PAGE = 30;

export async function hydrate(
  docs: PostDoc[],
  viewerId: ObjectId | null,
  repostedByMap: Map<string, ProfileDoc> = new Map()
): Promise<PublicPost[]> {
  if (!docs.length) return [];

  const [pCol, lCol, rCol] = await Promise.all([profiles(), likes(), reposts()]);
  const authorIds = [...new Set(docs.map((d) => d.authorId.toHexString()))].map((h) => new ObjectId(h));
  const postIds = docs.map((d) => d._id);

  const [authors, myLikes, myReposts] = await Promise.all([
    pCol.find({ _id: { $in: authorIds } }).toArray(),
    viewerId
      ? lCol.find({ userId: viewerId, postId: { $in: postIds } }).project<{ postId: ObjectId }>({ postId: 1 }).toArray()
      : Promise.resolve([] as { postId: ObjectId }[]),
    viewerId
      ? rCol.find({ userId: viewerId, postId: { $in: postIds } }).project<{ postId: ObjectId }>({ postId: 1 }).toArray()
      : Promise.resolve([] as { postId: ObjectId }[]),
  ]);

  const authorById = new Map(authors.map((a) => [a._id.toHexString(), a]));
  const likedSet = new Set(myLikes.map((l) => l.postId.toHexString()));
  const repostedSet = new Set(myReposts.map((r) => r.postId.toHexString()));

  return docs
    .map((d) => {
      const author = authorById.get(d.authorId.toHexString());
      if (!author) return null;
      return toPublicPost(d, author, {
        viewerHasLiked: likedSet.has(d._id.toHexString()),
        viewerHasReposted: repostedSet.has(d._id.toHexString()),
        repostedBy: repostedByMap.get(d._id.toHexString()) ?? null,
      });
    })
    .filter((p): p is PublicPost => p !== null);
}

export async function getPost(id: ObjectId, viewerId: ObjectId | null): Promise<PublicPost | null> {
  const col = await posts();
  const doc = await col.findOne({ _id: id, ...(await visibleAuthorFilter(viewerId)) });
  if (!doc) return null;
  const [hydrated] = await hydrate([doc], viewerId);
  return hydrated ?? null;
}

export async function getPostDoc(id: ObjectId): Promise<PostDoc | null> {
  const col = await posts();
  return col.findOne({ _id: id });
}

/**
 * The home feed: strictly chronological, from people you follow plus your own,
 * never ranked. Reposts are interleaved by the time they were reposted, which
 * is the only way a repost surfaces something older.
 */
export async function getFeed(
  viewerId: ObjectId,
  authorIds: ObjectId[],
  cursor: string | null = null,
  limit = 12
): Promise<Page<PublicPost>> {
  const size = Math.min(limit, MAX_PAGE);
  const [pCol, rCol, profCol] = await Promise.all([posts(), reposts(), profiles()]);
  const after = cursor ? decodeCursor(cursor) : null;
  const blocked = await blockedIdsFor(viewerId);

  const beforeCursor = after
    ? { $or: [{ createdAt: { $lt: after.date } }, { createdAt: after.date, _id: { $lt: after.id } }] }
    : {};

  const authorFilter = blocked.length
    ? { $in: authorIds, $nin: blocked }
    : { $in: authorIds };

  const [originals, repostRows] = await Promise.all([
    pCol.find({ authorId: authorFilter, ...beforeCursor }).sort({ createdAt: -1, _id: -1 }).limit(size + 1).toArray(),
    rCol.find({ userId: { $in: authorIds }, ...beforeCursor }).sort({ createdAt: -1, _id: -1 }).limit(size + 1).toArray(),
  ]);

  type Entry = { at: Date; id: ObjectId; postId: ObjectId; reposterId: ObjectId | null };
  const entries: Entry[] = [
    ...originals.map((p) => ({ at: p.createdAt, id: p._id, postId: p._id, reposterId: null })),
    ...repostRows.map((r) => ({ at: r.createdAt, id: r._id, postId: r.postId, reposterId: r.userId })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime() || (b.id.toHexString() > a.id.toHexString() ? 1 : -1));

  // If a post appears as both an original and a repost in one page, the newer
  // entry wins and the post is shown once.
  const seen = new Set<string>();
  const merged = entries.filter((e) => {
    const k = e.postId.toHexString();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  const page = merged.slice(0, size);
  const hasMore = merged.length > size;

  // Hidden = blocked, plus private accounts the viewer doesn't follow: a
  // repost must not carry a private post to people who can't see it.
  const hidden = [...blocked, ...(await privateHiddenFor(viewerId))];
  const docs = await pCol
    .find({
      _id: { $in: page.map((e) => e.postId) },
      ...(hidden.length ? { authorId: { $nin: hidden } } : {}),
    })
    .toArray();
  const docById = new Map(docs.map((d) => [d._id.toHexString(), d]));

  const reposterIds = page.map((e) => e.reposterId).filter((x): x is ObjectId => x !== null);
  const reposters = reposterIds.length ? await profCol.find({ _id: { $in: reposterIds } }).toArray() : [];
  const reposterById = new Map(reposters.map((r) => [r._id.toHexString(), r]));

  const ordered: PostDoc[] = [];
  const repostedByMap = new Map<string, ProfileDoc>();
  for (const e of page) {
    const doc = docById.get(e.postId.toHexString());
    if (!doc) continue;
    ordered.push(doc);
    if (e.reposterId) {
      const rp = reposterById.get(e.reposterId.toHexString());
      if (rp) repostedByMap.set(doc._id.toHexString(), rp);
    }
  }

  const last = page.at(-1);
  return {
    items: await hydrate(ordered, viewerId, repostedByMap),
    nextCursor: hasMore && last ? encodeCursor(last.at, last.id) : null,
  };
}

/** Public timeline, optionally filtered by tag. Chronological, never ranked. */
export async function getExploreFeed(
  viewerId: ObjectId | null,
  tag: string | null = null,
  cursor: string | null = null,
  limit = 12
): Promise<Page<PublicPost>> {
  const size = Math.min(limit, MAX_PAGE);
  const col = await posts();
  const after = cursor ? decodeCursor(cursor) : null;

  const docs = await col
    .find({
      ...(await visibleAuthorFilter(viewerId)),
      ...(tag ? { tags: tag.toLowerCase() } : {}),
      ...(after
        ? { $or: [{ createdAt: { $lt: after.date } }, { createdAt: after.date, _id: { $lt: after.id } }] }
        : {}),
    })
    .sort({ createdAt: -1, _id: -1 })
    .limit(size + 1)
    .toArray();

  const page = docs.slice(0, size);
  const last = page.at(-1);
  return {
    items: await hydrate(page, viewerId),
    nextCursor: docs.length > size && last ? encodeCursor(last.createdAt, last._id) : null,
  };
}

/**
 * A profile's own grid. Pinned posts lead the first page, in the order they
 * were pinned; the chronological rest never repeats them.
 */
export async function getUserPosts(
  authorId: ObjectId,
  viewerId: ObjectId | null,
  cursor: string | null = null,
  limit = 18
): Promise<Page<PublicPost>> {
  const size = Math.min(limit, MAX_PAGE);
  const [col, pCol] = await Promise.all([posts(), profiles()]);
  const after = cursor ? decodeCursor(cursor) : null;
  const visible = await visibleAuthorFilter(viewerId);
  const author = await pCol.findOne({ _id: authorId }, { projection: { pinnedPostIds: 1 } });
  const pinnedIds = author?.pinnedPostIds ?? [];

  // $and, never a spread: the block filter is itself on authorId, and
  // spreading it after `authorId` would REPLACE the author constraint — a
  // viewer with any block would see everyone's posts on this grid.
  const docs = await col
    .find({
      $and: [
        { authorId },
        visible,
        pinnedIds.length ? { _id: { $nin: pinnedIds } } : {},
        after
          ? { $or: [{ createdAt: { $lt: after.date } }, { createdAt: after.date, _id: { $lt: after.id } }] }
          : {},
      ],
    })
    .sort({ createdAt: -1, _id: -1 })
    .limit(size + 1)
    .toArray();

  let pinned: PostDoc[] = [];
  if (!after && pinnedIds.length) {
    const found = await col.find({ $and: [{ _id: { $in: pinnedIds }, authorId }, visible] }).toArray();
    const byId = new Map(found.map((d) => [d._id.toHexString(), d]));
    pinned = pinnedIds.flatMap((id) => byId.get(id.toHexString()) ?? []);
  }

  const page = docs.slice(0, size);
  const last = page.at(-1);
  return {
    items: await hydrate([...pinned, ...page], viewerId),
    nextCursor: docs.length > size && last ? encodeCursor(last.createdAt, last._id) : null,
  };
}

/**
 * "More like this", Pinterest's way: other posts that share this one's tags,
 * the ones sharing the most first, newest breaking ties. Falls back to the
 * author's other posts when a post has no tags. Block-filtered.
 */
export async function relatedPosts(
  postId: ObjectId,
  viewerId: ObjectId | null,
  limit = 12
): Promise<PublicPost[]> {
  const col = await posts();
  const post = await col.findOne({ _id: postId }, { projection: { tags: 1, authorId: 1 } });
  if (!post) return [];
  const visible = await visibleAuthorFilter(viewerId);

  let docs: PostDoc[];
  if (post.tags.length) {
    const candidates = await col
      .find({ _id: { $ne: postId }, tags: { $in: post.tags }, ...visible })
      .sort({ createdAt: -1 })
      .limit(80)
      .toArray();
    const want = new Set(post.tags);
    docs = candidates
      .map((d) => ({ d, overlap: d.tags.filter((t) => want.has(t)).length }))
      .sort((a, b) => b.overlap - a.overlap || b.d.createdAt.getTime() - a.d.createdAt.getTime())
      .slice(0, limit)
      .map((x) => x.d);
  } else {
    docs = [];
  }
  if (docs.length < limit) {
    const have = new Set([postId.toHexString(), ...docs.map((d) => d._id.toHexString())]);
    const more = await col
      .find({ $and: [{ authorId: post.authorId, _id: { $ne: postId } }, visible] })
      .sort({ createdAt: -1 })
      .limit(limit)
      .toArray();
    docs = [...docs, ...more.filter((d) => !have.has(d._id.toHexString()))].slice(0, limit);
  }
  return hydrate(docs, viewerId);
}

export async function createPost(
  authorId: ObjectId,
  input: {
    caption?: string;
    media: MediaItem[];
    songUrl?: string | null;
    song?: Song | null;
    overlays?: MediaOverlay[];
    tags: string[];
  }
): Promise<string> {
  if (input.media.length === 0) throw new AuthzError('A post needs a photo or video.', 400);
  const [col, pCol] = await Promise.all([posts(), profiles()]);
  const [cover] = input.media;
  const doc: PostDoc = {
    _id: new ObjectId(),
    authorId,
    ...(input.caption ? { caption: input.caption } : {}),
    mediaUrl: cover.url,
    mediaType: cover.type,
    media: input.media,
    ...(input.songUrl ? { songUrl: input.songUrl } : {}),
    ...(input.song ? { song: input.song } : {}),
    ...(input.overlays?.length ? { overlays: input.overlays.slice(0, 12) } : {}),
    tags: input.tags,
    likeCount: 0,
    repostCount: 0,
    commentCount: 0,
    createdAt: new Date(),
  };

  await col.insertOne(doc);
  await pCol.updateOne({ _id: authorId }, { $inc: { postCount: 1 } });
  return doc._id.toHexString();
}

/** Deletes a post and its edges. Returns the media URLs it used, for cleanup. */
export async function deletePost(postId: ObjectId, viewerId: ObjectId): Promise<string[]> {
  const [col, pCol, lCol, rCol, cCol] = await Promise.all([
    posts(), profiles(), likes(), reposts(), comments(),
  ]);

  const doc = await col.findOne({ _id: postId });
  if (!doc) throw new AuthzError('Post not found.', 404);
  assertOwner(doc.authorId, viewerId);

  await col.deleteOne({ _id: postId });
  await Promise.all([
    pCol.updateOne({ _id: doc.authorId, postCount: { $gt: 0 } }, { $inc: { postCount: -1 } }),
    pCol.updateOne({ _id: doc.authorId }, { $pull: { pinnedPostIds: postId } }),
    lCol.deleteMany({ postId }),
    rCol.deleteMany({ postId }),
    cCol.deleteMany({ postId }),
  ]);
  return doc.media?.length ? doc.media.map((m) => m.url) : [doc.mediaUrl];
}

export async function toggleLike(
  viewerId: ObjectId,
  postId: ObjectId
): Promise<{ liked: boolean; count: number }> {
  const [lCol, pCol] = await Promise.all([likes(), posts()]);
  const post = await pCol.findOne({ _id: postId });
  if (!post) throw new AuthzError('Post not found.', 404);
  await assertCanSeeAuthor(viewerId, post.authorId);

  const existing = await lCol.findOne({ userId: viewerId, postId });

  if (existing) {
    await lCol.deleteOne({ _id: existing._id });
    const updated = await pCol.findOneAndUpdate(
      { _id: postId, likeCount: { $gt: 0 } },
      { $inc: { likeCount: -1 } },
      { returnDocument: 'after' }
    );
    return { liked: false, count: updated?.likeCount ?? Math.max(0, post.likeCount - 1) };
  }

  await lCol.insertOne({ _id: new ObjectId(), userId: viewerId, postId, createdAt: new Date() });
  const updated = await pCol.findOneAndUpdate(
    { _id: postId },
    { $inc: { likeCount: 1 } },
    { returnDocument: 'after' }
  );
  return { liked: true, count: updated?.likeCount ?? post.likeCount + 1 };
}

export async function toggleRepost(
  viewerId: ObjectId,
  postId: ObjectId,
  caption?: string
): Promise<{ reposted: boolean; count: number }> {
  const [rCol, pCol] = await Promise.all([reposts(), posts()]);
  const post = await pCol.findOne({ _id: postId });
  if (!post) throw new AuthzError('Post not found.', 404);
  await assertCanSeeAuthor(viewerId, post.authorId);

  const existing = await rCol.findOne({ userId: viewerId, postId });

  if (existing) {
    await rCol.deleteOne({ _id: existing._id });
    const updated = await pCol.findOneAndUpdate(
      { _id: postId, repostCount: { $gt: 0 } },
      { $inc: { repostCount: -1 } },
      { returnDocument: 'after' }
    );
    return { reposted: false, count: updated?.repostCount ?? Math.max(0, post.repostCount - 1) };
  }

  await rCol.insertOne({
    _id: new ObjectId(),
    userId: viewerId,
    postId,
    ...(caption ? { caption } : {}),
    createdAt: new Date(),
  });
  const updated = await pCol.findOneAndUpdate(
    { _id: postId },
    { $inc: { repostCount: 1 } },
    { returnDocument: 'after' }
  );
  return { reposted: true, count: updated?.repostCount ?? post.repostCount + 1 };
}

export async function listComments(
  postId: ObjectId,
  viewerId: ObjectId | null,
  limit = 50
): Promise<PublicComment[]> {
  const [cCol, pCol] = await Promise.all([comments(), profiles()]);
  const blocked = await blockedIdsFor(viewerId);

  const rows = await cCol
    .find({ postId, ...(blocked.length ? { authorId: { $nin: blocked } } : {}) })
    .sort({ createdAt: 1 })
    .limit(limit)
    .toArray();

  if (!rows.length) return [];
  const authors = await pCol
    .find({ _id: { $in: [...new Set(rows.map((r) => r.authorId.toHexString()))].map((h) => new ObjectId(h)) } })
    .toArray();
  const byId = new Map(authors.map((a) => [a._id.toHexString(), a]));

  return rows
    .map((r) => {
      const a = byId.get(r.authorId.toHexString());
      return a ? toPublicComment(r, a, viewerId) : null;
    })
    .filter((c): c is PublicComment => c !== null);
}

export async function addComment(
  viewerId: ObjectId,
  postId: ObjectId,
  content: string
): Promise<string> {
  const [cCol, pCol] = await Promise.all([comments(), posts()]);
  const post = await pCol.findOne({ _id: postId });
  if (!post) throw new AuthzError('Post not found.', 404);
  await assertCanSeeAuthor(viewerId, post.authorId);

  // The author's "who can comment" setting.
  if (!post.authorId.equals(viewerId)) {
    const profCol = await profiles();
    const author = await profCol.findOne({ _id: post.authorId }, { projection: { prefs: 1 } });
    const rule = author?.prefs?.comments ?? 'everyone';
    if (rule === 'off') throw new AuthzError('Comments are turned off for this post.', 403);
    if (rule === 'followers') {
      const fCol = await follows();
      const edge = await fCol.findOne({ followerId: viewerId, followingId: post.authorId }, { projection: { _id: 1 } });
      if (!edge) throw new AuthzError('Only their followers can comment.', 403);
    }
  }

  const id = new ObjectId();
  await cCol.insertOne({
    _id: id,
    postId,
    authorId: viewerId,
    postAuthorId: post.authorId,
    content,
    createdAt: new Date(),
  });
  await pCol.updateOne({ _id: postId }, { $inc: { commentCount: 1 } });
  return id.toHexString();
}

/** Author OR post owner, mirroring comments_delete_author_or_post_owner. */
export async function deleteComment(viewerId: ObjectId, commentId: ObjectId): Promise<void> {
  const [cCol, pCol] = await Promise.all([comments(), posts()]);
  const doc = await cCol.findOne({ _id: commentId });
  if (!doc) throw new AuthzError('Comment not found.', 404);

  if (!doc.authorId.equals(viewerId) && !doc.postAuthorId.equals(viewerId)) {
    throw new AuthzError('That is not yours to delete.', 403);
  }

  await cCol.deleteOne({ _id: commentId });
  await pCol.updateOne({ _id: doc.postId, commentCount: { $gt: 0 } }, { $inc: { commentCount: -1 } });
}
