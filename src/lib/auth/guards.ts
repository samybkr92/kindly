import 'server-only';
import { cache } from 'react';
import { ObjectId } from 'mongodb';
import { blocks, conversations, follows, profiles } from '@/lib/db/collections';
import { getSessionUserId } from './session';

/**
 * ===========================================================================
 * Authorisation layer
 *
 * MongoDB has no Row Level Security. In the Postgres design the database
 * refused an unauthorised read even if the application asked for it; here the
 * database will hand over anything it is asked for, so THIS FILE is the entire
 * boundary. Every rule that used to be a policy is a function below.
 *
 * The rules, unchanged in intent from the reviewed policy set:
 *   - profiles/posts/stories/boards/achievements/comments: public, minus blocks
 *     — and minus a PRIVATE account's content for anyone who doesn't follow it
 *   - likes/reposts: PUBLIC, counts included
 *   - follows: public, minus blocks
 *   - conversations/messages: participants only
 *   - reports: reporter or admin
 *   - blocks: blocker only
 *
 * Two conventions keep this honest:
 *   1. Nothing outside src/lib/db/repositories may import from
 *      src/lib/db/collections. Repositories are the only code that touches a
 *      collection, and every read path there takes a viewer.
 *   2. Every public-content query spreads `visibleAuthorFilter()` into its
 *      filter. A query that forgets it leaks blocked users' content.
 * ===========================================================================
 */

export class AuthzError extends Error {
  readonly status: number;
  constructor(message: string, status = 403) {
    super(message);
    this.name = 'AuthzError';
    this.status = status;
  }
}

/** Throws unless somebody is signed in. */
export async function requireUserId(): Promise<ObjectId> {
  const id = await getSessionUserId();
  if (!id) throw new AuthzError('You need to be signed in.', 401);
  return id;
}

/**
 * Every account the viewer is blocked with, in EITHER direction.
 *
 * `cache()` memoises this for the lifetime of one request, so a feed rendering
 * 30 posts pays for one query rather than 30 — this is the replacement for the
 * InitPlan optimisation that `(select auth.uid())` gave the SQL policies.
 */
export const blockedIdsFor = cache(async (viewerId: ObjectId | null): Promise<ObjectId[]> => {
  if (!viewerId) return [];
  const col = await blocks();
  const rows = await col
    .find({ $or: [{ blockerId: viewerId }, { blockedId: viewerId }] })
    .project<{ blockerId: ObjectId; blockedId: ObjectId }>({ blockerId: 1, blockedId: 1 })
    .toArray();

  const out = new Map<string, ObjectId>();
  for (const r of rows) {
    const other = r.blockerId.equals(viewerId) ? r.blockedId : r.blockerId;
    out.set(other.toHexString(), other);
  }
  return [...out.values()];
});

/**
 * The filter fragment that hides blocked people's content. Spread it into every
 * query over public content:
 *
 *   col.find({ ...(await visibleAuthorFilter(viewerId)), tags: tag })
 *
 * Defaults to the `authorId` field; pass a name for collections that call it
 * something else.
 */
export async function visibleAuthorFilter(
  viewerId: ObjectId | null,
  field = 'authorId'
): Promise<Record<string, unknown>> {
  const blocked = await blockedIdsFor(viewerId);
  // Profiles themselves (field '_id') stay findable when private, the way
  // Instagram shows a private account's name and photo; their CONTENT is
  // what a non-follower cannot see.
  const hidden = field === '_id' ? blocked : [...blocked, ...(await privateHiddenFor(viewerId))];
  return hidden.length ? { [field]: { $nin: hidden } } : {};
}

/**
 * Private accounts whose content the viewer may not see: every private
 * account except their own and the ones they follow (an approved follow is
 * the only way in). Memoised per request, like blockedIdsFor.
 */
export const privateHiddenFor = cache(async (viewerId: ObjectId | null): Promise<ObjectId[]> => {
  const pCol = await profiles();
  const priv = await pCol.find({ isPrivate: true }).project<{ _id: ObjectId }>({ _id: 1 }).toArray();
  if (!priv.length) return [];
  if (!viewerId) return priv.map((p) => p._id);
  const fCol = await follows();
  const followed = await fCol
    .find({ followerId: viewerId, followingId: { $in: priv.map((p) => p._id) } })
    .project<{ followingId: ObjectId }>({ followingId: 1 })
    .toArray();
  const allowed = new Set([viewerId.toHexString(), ...followed.map((f) => f.followingId.toHexString())]);
  return priv.map((p) => p._id).filter((id) => !allowed.has(id.toHexString()));
});

/** Whether the viewer may see someone's content: not blocked, and not a private account they don't follow. */
export async function canSeeContentOf(viewerId: ObjectId | null, ownerId: ObjectId): Promise<boolean> {
  if (await isBlockedWith(viewerId, ownerId)) return false;
  const hidden = await privateHiddenFor(viewerId);
  return !hidden.some((h) => h.equals(ownerId));
}

/** Refuses touching someone's content (like, repost, comment, save) that the viewer cannot see. */
export async function assertCanSeeAuthor(viewerId: ObjectId, authorId: ObjectId): Promise<void> {
  await assertNotBlockedWith(viewerId, authorId);
  const hidden = await privateHiddenFor(viewerId);
  if (hidden.some((h) => h.equals(authorId))) {
    throw new AuthzError('This account is private.', 403);
  }
}

/** True when the viewer and `target` are blocked in either direction. */
export async function isBlockedWith(
  viewerId: ObjectId | null,
  target: ObjectId
): Promise<boolean> {
  const blocked = await blockedIdsFor(viewerId);
  return blocked.some((id) => id.equals(target));
}

/** Refuses an interaction (follow, like, repost, comment, DM) across a block. */
export async function assertNotBlockedWith(
  viewerId: ObjectId,
  target: ObjectId
): Promise<void> {
  if (await isBlockedWith(viewerId, target)) {
    throw new AuthzError('That action is not available.', 404);
  }
}

/** Ownership check for edit/delete on own content. */
export function assertOwner(ownerId: ObjectId, viewerId: ObjectId): void {
  if (!ownerId.equals(viewerId)) {
    throw new AuthzError('That is not yours to change.', 403);
  }
}

/**
 * The most important check in the app — the replacement for
 * `messages_select_participant`.
 *
 * Because participantIds is embedded on the conversation, this is one indexed
 * predicate rather than a join, and there is exactly one way to express it.
 */
export async function assertConversationParticipant(
  conversationId: ObjectId,
  viewerId: ObjectId
): Promise<void> {
  const col = await conversations();
  const ok = await col.findOne(
    { _id: conversationId, participantIds: viewerId },
    { projection: { _id: 1 } }
  );
  if (!ok) {
    // 404 rather than 403: confirming a thread exists is itself a leak.
    throw new AuthzError('Conversation not found.', 404);
  }
}

/** True when nobody in the thread is blocked with the viewer. */
export async function conversationHasBlock(
  conversationId: ObjectId,
  viewerId: ObjectId
): Promise<boolean> {
  const col = await conversations();
  const conv = await col.findOne(
    { _id: conversationId },
    { projection: { participantIds: 1 } }
  );
  if (!conv) return true;
  const blocked = await blockedIdsFor(viewerId);
  return conv.participantIds.some(
    (p) => !p.equals(viewerId) && blocked.some((b) => b.equals(p))
  );
}

/**
 * Admin check for the moderation view.
 *
 * `isAdmin` is never writable through any profile update path — see the
 * PROFILE_IMMUTABLE_FIELDS strip in the profiles repository, which is this
 * design's version of the guard_admin_flag trigger.
 */
export async function assertAdmin(viewerId: ObjectId): Promise<void> {
  const col = await profiles();
  const me = await col.findOne({ _id: viewerId }, { projection: { isAdmin: 1 } });
  if (!me?.isAdmin) {
    throw new AuthzError('Not found.', 404);
  }
}

/** Fields no user-supplied payload may ever set on their own profile. */
export const PROFILE_IMMUTABLE_FIELDS = [
  '_id',
  'isAdmin',
  'followerCount',
  'followingCount',
  'postCount',
  'createdAt',
  'usernameLower',
] as const;

/**
 * Strips server-controlled fields from an inbound patch. Zod already omits
 * them, but this runs on the object that actually reaches $set — so a future
 * schema change cannot silently open a privilege-escalation path.
 */
export function stripImmutable<T extends Record<string, unknown>>(patch: T): Partial<T> {
  const out = { ...patch };
  for (const f of PROFILE_IMMUTABLE_FIELDS) delete out[f as keyof T];
  return out;
}
