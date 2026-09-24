import 'server-only';
import { ObjectId } from 'mongodb';
import { achievements, boardPosts, boards, posts, profiles } from '../collections';
import {
  toPublicAchievement, toPublicBoard, toPublicPost,
  type PublicAchievement, type PublicBoard, type PublicPost,
} from '../dto';
import { AuthzError, assertOwner, canSeeContentOf, isBlockedWith, visibleAuthorFilter } from '@/lib/auth/guards';

/**
 * Boards (Pinterest-style collections) and the achievements timeline.
 *
 * boardPosts is a separate collection rather than an array on the board: a
 * board can hold thousands of items, and an unbounded embedded array cannot be
 * paginated and gets expensive to update.
 */

export async function listBoards(
  ownerId: ObjectId,
  viewerId: ObjectId | null
): Promise<PublicBoard[]> {
  if (!(await canSeeContentOf(viewerId, ownerId))) return [];
  const col = await boards();
  const docs = await col.find({ ownerId }).sort({ createdAt: -1 }).toArray();
  return docs.map(toPublicBoard);
}

export async function getBoard(
  boardId: ObjectId,
  viewerId: ObjectId | null
): Promise<{ board: PublicBoard; owner: ObjectId } | null> {
  const col = await boards();
  const doc = await col.findOne({ _id: boardId });
  if (!doc) return null;
  if (!(await canSeeContentOf(viewerId, doc.ownerId))) return null;
  return { board: toPublicBoard(doc), owner: doc.ownerId };
}

export async function getBoardPosts(
  boardId: ObjectId,
  viewerId: ObjectId | null,
  limit = 48
): Promise<PublicPost[]> {
  const [bpCol, pCol, profCol] = await Promise.all([boardPosts(), posts(), profiles()]);

  const rows = await bpCol.find({ boardId }).sort({ addedAt: -1 }).limit(limit).toArray();
  if (!rows.length) return [];

  const docs = await pCol
    .find({ _id: { $in: rows.map((r) => r.postId) }, ...(await visibleAuthorFilter(viewerId)) })
    .toArray();
  if (!docs.length) return [];

  const authors = await profCol
    .find({ _id: { $in: [...new Set(docs.map((d) => d.authorId.toHexString()))].map((h) => new ObjectId(h)) } })
    .toArray();
  const byId = new Map(authors.map((a) => [a._id.toHexString(), a]));
  const docById = new Map(docs.map((d) => [d._id.toHexString(), d]));

  return rows
    .map((r) => {
      const d = docById.get(r.postId.toHexString());
      const a = d ? byId.get(d.authorId.toHexString()) : null;
      return d && a ? toPublicPost(d, a) : null;
    })
    .filter((p): p is PublicPost => p !== null);
}

export async function createBoard(
  ownerId: ObjectId,
  input: { title: string; coverUrl?: string | null }
): Promise<string> {
  const col = await boards();
  const id = new ObjectId();
  await col.insertOne({
    _id: id,
    ownerId,
    title: input.title,
    ...(input.coverUrl ? { coverUrl: input.coverUrl } : {}),
    postCount: 0,
    createdAt: new Date(),
  });
  return id.toHexString();
}

/**
 * The owner's boards, newest first, each marked with whether it already holds
 * `postId` — what the Save menu on a post shows.
 */
export async function boardsForPost(
  ownerId: ObjectId,
  postId: ObjectId
): Promise<{ id: string; title: string; saved: boolean }[]> {
  const [col, bpCol] = await Promise.all([boards(), boardPosts()]);
  const [mine, holding] = await Promise.all([
    col.find({ ownerId }).sort({ createdAt: -1 }).limit(100).toArray(),
    bpCol.find({ ownerId, postId }).project<{ boardId: ObjectId }>({ boardId: 1 }).toArray(),
  ]);
  const saved = new Set(holding.map((h) => h.boardId.toHexString()));
  return mine.map((b) => ({ id: b._id.toHexString(), title: b.title, saved: saved.has(b._id.toHexString()) }));
}

export async function deleteBoard(boardId: ObjectId, viewerId: ObjectId): Promise<void> {
  const [col, bpCol] = await Promise.all([boards(), boardPosts()]);
  const doc = await col.findOne({ _id: boardId });
  if (!doc) throw new AuthzError('Board not found.', 404);
  assertOwner(doc.ownerId, viewerId);
  await col.deleteOne({ _id: boardId });
  await bpCol.deleteMany({ boardId });
}

/** Only the board owner may add to it — mirrors board_posts_insert_own_board. */
export async function addPostToBoard(
  viewerId: ObjectId,
  boardId: ObjectId,
  postId: ObjectId
): Promise<void> {
  const [col, bpCol, pCol] = await Promise.all([boards(), boardPosts(), posts()]);

  const board = await col.findOne({ _id: boardId });
  if (!board) throw new AuthzError('Board not found.', 404);
  assertOwner(board.ownerId, viewerId);

  // The post must be one the viewer can actually see.
  const post = await pCol.findOne({ _id: postId, ...(await visibleAuthorFilter(viewerId)) });
  if (!post) throw new AuthzError('Post not found.', 404);

  const res = await bpCol.updateOne(
    { boardId, postId },
    { $setOnInsert: { boardId, postId, ownerId: viewerId, addedAt: new Date() } },
    { upsert: true }
  );
  if (res.upsertedCount === 1) {
    await col.updateOne({ _id: boardId }, { $inc: { postCount: 1 } });
  }
}

export async function removePostFromBoard(
  viewerId: ObjectId,
  boardId: ObjectId,
  postId: ObjectId
): Promise<void> {
  const [col, bpCol] = await Promise.all([boards(), boardPosts()]);
  const board = await col.findOne({ _id: boardId });
  if (!board) throw new AuthzError('Board not found.', 404);
  assertOwner(board.ownerId, viewerId);

  const res = await bpCol.deleteOne({ boardId, postId });
  if (res.deletedCount === 1) {
    await col.updateOne({ _id: boardId, postCount: { $gt: 0 } }, { $inc: { postCount: -1 } });
  }
}

// ---------------------------------------------------------------------------
// Achievements — LinkedIn's timeline shape, deliberately not professional
// ---------------------------------------------------------------------------

export async function listAchievements(
  authorId: ObjectId,
  viewerId: ObjectId | null
): Promise<PublicAchievement[]> {
  if (!(await canSeeContentOf(viewerId, authorId))) return [];
  const col = await achievements();
  const docs = await col.find({ authorId }).sort({ date: -1, createdAt: -1 }).limit(100).toArray();
  return docs.map(toPublicAchievement);
}

export async function createAchievement(
  authorId: ObjectId,
  input: { title: string; description?: string; date?: Date | null; icon?: string | null }
): Promise<string> {
  const col = await achievements();
  const id = new ObjectId();
  await col.insertOne({
    _id: id,
    authorId,
    title: input.title,
    ...(input.description ? { description: input.description } : {}),
    ...(input.date ? { date: input.date } : {}),
    ...(input.icon ? { icon: input.icon } : {}),
    createdAt: new Date(),
  });
  return id.toHexString();
}

export async function deleteAchievement(id: ObjectId, viewerId: ObjectId): Promise<void> {
  const col = await achievements();
  const doc = await col.findOne({ _id: id });
  if (!doc) throw new AuthzError('Not found.', 404);
  assertOwner(doc.authorId, viewerId);
  await col.deleteOne({ _id: id });
}
