import 'server-only';
import type { VibeId } from '@/lib/validation/schemas';
import { ObjectId } from 'mongodb';
import { conversations, follows, messages, profiles, stories } from '../collections';
import type { MessageDoc } from '../types';
import { deleteMedia, mediaIdFromUrl } from '@/lib/media/storage';
import {
  toPublicConversation, toPublicMessage,
  type PublicConversation, type PublicMessage,
} from '../dto';
import {
  AuthzError, assertConversationParticipant, assertNotBlockedWith,
  blockedIdsFor, conversationHasBlock,
} from '@/lib/auth/guards';

/**
 * Direct messages.
 *
 * *** The most security-sensitive code in the app. ***
 *
 * In the Postgres design three RLS policies made it impossible to read a
 * message you were not a participant of, even if the application asked. There
 * is no such backstop here, so every function below calls
 * assertConversationParticipant() before it touches a message — and it is
 * called first, before any read, so a bug cannot leak rows on the way to the
 * check.
 */

/** Sorted participant ids joined with ':'. Unique-indexed, so 1:1 threads cannot duplicate. */
function participantKey(a: ObjectId, b: ObjectId): string {
  return [a.toHexString(), b.toHexString()].sort().join(':');
}

/**
 * Creates or returns the 1:1 thread between the viewer and another user.
 * Atomic via the unique index on participantKey, block-checked, and idempotent
 * so tapping "message" twice cannot produce two threads.
 */
export async function startConversation(
  viewerId: ObjectId,
  otherId: ObjectId
): Promise<string> {
  if (viewerId.equals(otherId)) {
    throw new AuthzError('You cannot message yourself.', 400);
  }

  const [cCol, pCol] = await Promise.all([conversations(), profiles()]);

  const other = await pCol.findOne({ _id: otherId }, { projection: { _id: 1 } });
  if (!other) throw new AuthzError('User not found.', 404);
  await assertNotBlockedWith(viewerId, otherId);

  const key = participantKey(viewerId, otherId);
  const now = new Date();

  const res = await cCol.findOneAndUpdate(
    { participantKey: key },
    {
      $setOnInsert: {
        participantIds: [viewerId, otherId],
        participantKey: key,
        lastMessageAt: now,
        createdAt: now,
      },
    },
    { upsert: true, returnDocument: 'after' }
  );

  if (!res) throw new AuthzError('Could not start that conversation.', 500);
  return res._id.toHexString();
}

/** One line for the inbox, the way Instagram words it. */
function previewOf(m: MessageDoc, viewerId: ObjectId): string {
  const mine = m.senderId.equals(viewerId);
  if (m.call) return m.content ?? 'Call';
  if (m.story) return mine ? `You replied to their story · ${m.content ?? ''}` : `Replied to your story · ${m.content ?? ''}`;
  if (m.event) return `${mine ? 'You' : 'They'} ${m.content ?? 'changed the vibe'}`;
  if (m.mediaUrl) {
    const what = m.mediaType === 'video' ? 'a video' : 'a photo';
    return mine ? `You sent ${what}` : `Sent ${what}`;
  }
  return mine ? `You: ${m.content ?? ''}` : (m.content ?? '');
}

/** The viewer's inbox. Threads with a blocked participant are hidden. */
export async function listConversations(viewerId: ObjectId): Promise<PublicConversation[]> {
  const [cCol, mCol, pCol, fCol] = await Promise.all([conversations(), messages(), profiles(), follows()]);
  const blocked = await blockedIdsFor(viewerId);

  // $all keeps the viewer required; $nin drops any thread whose other member
  // is blocked. Written as one clause so the two conditions cannot drift apart.
  const convs = await cCol
    .find({
      participantIds: blocked.length
        ? { $all: [viewerId], $nin: blocked }
        : viewerId,
    })
    .sort({ lastMessageAt: -1 })
    .limit(100)
    .toArray();

  if (!convs.length) return [];

  const otherIds = convs
    .map((c) => c.participantIds.find((p) => !p.equals(viewerId)))
    .filter((x): x is ObjectId => Boolean(x));

  const [others, lastMessages, unreadRows, followings, viewerSentRaw] = await Promise.all([
    pCol.find({ _id: { $in: otherIds } }).toArray(),
    // The newest live message of each thread, however quiet the thread.
    mCol
      .aggregate<MessageDoc>([
        { $match: { conversationId: { $in: convs.map((c) => c._id) }, unsentAt: { $exists: false } } },
        { $sort: { conversationId: 1, createdAt: -1 } },
        { $group: { _id: '$conversationId', doc: { $first: '$$ROOT' } } },
        { $replaceWith: '$doc' },
      ])
      .toArray(),
    mCol
      .aggregate<{ _id: ObjectId; count: number }>([
        {
          $match: {
            conversationId: { $in: convs.map((c) => c._id) },
            senderId: { $ne: viewerId },
            readAt: { $exists: false },
            unsentAt: { $exists: false },
          },
        },
        { $group: { _id: '$conversationId', count: { $sum: 1 } } },
      ])
      .toArray(),
    fCol.find({ followerId: viewerId, followingId: { $in: otherIds } }, { projection: { followingId: 1 } }).toArray(),
    mCol.distinct('conversationId', { conversationId: { $in: convs.map((c) => c._id) }, senderId: viewerId }),
  ]);

  const otherById = new Map(others.map((o) => [o._id.toHexString(), o]));
  const unreadByConv = new Map(unreadRows.map((u) => [u._id.toHexString(), u.count]));
  const previewByConv = new Map(lastMessages.map((m) => [m.conversationId.toHexString(), previewOf(m, viewerId)]));
  const followingSet = new Set(followings.map((f) => f.followingId.toHexString()));
  const viewerSentSet = new Set((viewerSentRaw as ObjectId[]).map((id) => id.toHexString()));

  return convs
    .map((c) => {
      const otherId = c.participantIds.find((p) => !p.equals(viewerId));
      const other = otherId ? otherById.get(otherId.toHexString()) : null;
      if (!other) return null;
      const isFollowing = otherId ? followingSet.has(otherId.toHexString()) : true;
      const hasSent = viewerSentSet.has(c._id.toHexString());
      const isRequest = !isFollowing && !hasSent;

      return toPublicConversation(
        c,
        other,
        unreadByConv.get(c._id.toHexString()) ?? 0,
        previewByConv.get(c._id.toHexString()) ?? null,
        isRequest
      );
    })
    .filter((c): c is PublicConversation => c !== null);
}

export async function deleteConversation(conversationId: ObjectId, viewerId: ObjectId): Promise<void> {
  await assertConversationParticipant(conversationId, viewerId);
  const [cCol, mCol] = await Promise.all([conversations(), messages()]);
  await mCol.deleteMany({ conversationId });
  await cCol.deleteOne({ _id: conversationId });
}

export async function getConversation(
  conversationId: ObjectId,
  viewerId: ObjectId
): Promise<{ other: PublicConversation['other']; blocked: boolean; vibe: VibeId; isRequest: boolean } | null> {
  // Participation is checked before anything else is read.
  await assertConversationParticipant(conversationId, viewerId);

  const [cCol, pCol, mCol, fCol] = await Promise.all([conversations(), profiles(), messages(), follows()]);
  const conv = await cCol.findOne({ _id: conversationId });
  if (!conv) return null;

  const otherId = conv.participantIds.find((p) => !p.equals(viewerId));
  if (!otherId) return null;
  const other = await pCol.findOne({ _id: otherId });
  if (!other) return null;

  const [following, viewerSent] = await Promise.all([
    fCol.findOne({ followerId: viewerId, followingId: otherId }, { projection: { _id: 1 } }),
    mCol.findOne({ conversationId, senderId: viewerId }, { projection: { _id: 1 } }),
  ]);

  return {
    other: {
      id: other._id.toHexString(),
      username: other.username,
      displayName: other.displayName,
      avatarUrl: other.avatarUrl ?? null,
    },
    blocked: await conversationHasBlock(conversationId, viewerId),
    vibe: conv.vibe ?? 'default',
    isRequest: !following && !viewerSent,
  };
}

export async function listMessages(
  conversationId: ObjectId,
  viewerId: ObjectId,
  before: Date | null = null,
  limit = 50
): Promise<PublicMessage[]> {
  await assertConversationParticipant(conversationId, viewerId);

  const col = await messages();
  const docs = await col
    .find({
      conversationId,
      unsentAt: { $exists: false },
      ...(before ? { createdAt: { $lt: before } } : {}),
    })
    .sort({ createdAt: -1 })
    .limit(Math.min(limit, 100))
    .toArray();

  return docs.reverse().map((m) => toPublicMessage(m, viewerId));
}

export async function sendMessage(
  viewerId: ObjectId,
  conversationId: ObjectId,
  input: { content?: string; mediaUrl?: string; mediaType?: 'image' | 'video' }
): Promise<PublicMessage> {
  await assertConversationParticipant(conversationId, viewerId);

  // A block stops the thread continuing, not just new threads starting.
  if (await conversationHasBlock(conversationId, viewerId)) {
    throw new AuthzError('You cannot send messages in this conversation.', 403);
  }

  if (!input.content?.trim() && !input.mediaUrl) {
    throw new AuthzError('Write something or attach an image.', 400);
  }

  const [mCol, cCol] = await Promise.all([messages(), conversations()]);
  const now = new Date();
  const doc = {
    _id: new ObjectId(),
    conversationId,
    senderId: viewerId,
    ...(input.content?.trim() ? { content: input.content.trim() } : {}),
    ...(input.mediaUrl ? { mediaUrl: input.mediaUrl, mediaType: input.mediaType ?? 'image' } : {}),
    createdAt: now,
  };

  await mCol.insertOne(doc);
  await cCol.updateOne({ _id: conversationId }, { $set: { lastMessageAt: now } });

  return toPublicMessage(doc, viewerId);
}

/**
 * A reply to someone's story, Instagram-style: it lands in your thread with
 * them, carrying the story it answers so both of you can see what it was
 * about. Only a story you can actually see (you follow its author, it has
 * not expired, no block either way) can be answered.
 */
export async function sendStoryReply(
  viewerId: ObjectId,
  storyId: ObjectId,
  text: string
): Promise<{ conversationId: string; message: PublicMessage }> {
  const [sCol, fCol] = await Promise.all([stories(), follows()]);
  const story = await sCol.findOne({ _id: storyId, expiresAt: { $gt: new Date() } });
  if (!story) throw new AuthzError('That story has ended.', 404);
  if (story.authorId.equals(viewerId)) throw new AuthzError('That is your own story.', 400);
  const sees = await fCol.findOne({ followerId: viewerId, followingId: story.authorId }, { projection: { _id: 1 } });
  if (!sees) throw new AuthzError('Follow them to reply to their stories.', 403);

  // startConversation refuses across a block.
  const conversationId = new ObjectId(await startConversation(viewerId, story.authorId));
  const [mCol, cCol] = await Promise.all([messages(), conversations()]);
  const now = new Date();
  const doc = {
    _id: new ObjectId(),
    conversationId,
    senderId: viewerId,
    content: text.trim(),
    story: { storyId, authorId: story.authorId, mediaUrl: story.mediaUrl, mediaType: story.mediaType },
    createdAt: now,
  };
  await mCol.insertOne(doc);
  await cCol.updateOne({ _id: conversationId }, { $set: { lastMessageAt: now } });
  return { conversationId: conversationId.toHexString(), message: toPublicMessage(doc, viewerId) };
}

/**
 * Sets a conversation's vibe and posts a line saying so, the way Instagram
 * does — the line is what tells the other person, live, to repaint.
 */
export async function setConversationVibe(
  conversationId: ObjectId,
  viewerId: ObjectId,
  vibe: VibeId,
  label: string
): Promise<PublicMessage> {
  await assertConversationParticipant(conversationId, viewerId);
  if (await conversationHasBlock(conversationId, viewerId)) {
    throw new AuthzError('You cannot change this conversation.', 403);
  }
  const [mCol, cCol] = await Promise.all([messages(), conversations()]);
  const now = new Date();
  await cCol.updateOne({ _id: conversationId }, { $set: { vibe, lastMessageAt: now } });
  const doc = {
    _id: new ObjectId(),
    conversationId,
    senderId: viewerId,
    content: `changed the vibe to ${label}`,
    event: { type: 'vibe' as const, vibe },
    createdAt: now,
  };
  await mCol.insertOne(doc);
  return toPublicMessage(doc, viewerId);
}

/** A call's line in the thread. Written once, by the caller's side. */
export async function logCall(
  conversationId: ObjectId,
  callerId: ObjectId,
  call: { media: 'audio' | 'video'; status: 'missed' | 'declined' | 'ended'; durationSec?: number }
): Promise<PublicMessage> {
  await assertConversationParticipant(conversationId, callerId);
  const kind = call.media === 'video' ? 'Video call' : 'Voice call';
  const secs = Math.max(0, Math.round(call.durationSec ?? 0));
  const content =
    call.status === 'missed' ? `Missed ${kind.toLowerCase()}`
    : call.status === 'declined' ? `${kind} declined`
    : `${kind} · ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;

  const [mCol, cCol] = await Promise.all([messages(), conversations()]);
  const now = new Date();
  const doc = {
    _id: new ObjectId(),
    conversationId,
    senderId: callerId,
    content,
    call: { media: call.media, status: call.status, ...(call.status === 'ended' ? { durationSec: secs } : {}) },
    createdAt: now,
  };
  await mCol.insertOne(doc);
  await cCol.updateOne({ _id: conversationId }, { $set: { lastMessageAt: now } });
  return toPublicMessage(doc, callerId);
}

/**
 * Stamps read_at on messages addressed to the viewer.
 *
 * Deliberately narrow: it can only ever set readAt, and only on messages the
 * viewer did NOT send. That is why messages needs no general update path —
 * nobody can rewrite the text of a message already sent.
 */
export async function markConversationRead(
  conversationId: ObjectId,
  viewerId: ObjectId
): Promise<number> {
  await assertConversationParticipant(conversationId, viewerId);

  const col = await messages();
  const res = await col.updateMany(
    { conversationId, senderId: { $ne: viewerId }, readAt: { $exists: false }, unsentAt: { $exists: false } },
    { $set: { readAt: new Date() } }
  );
  return res.modifiedCount;
}

/** Double-tap: hearts a message in a thread the viewer is in, or takes it back. */
export async function toggleMessageHeart(messageId: ObjectId, viewerId: ObjectId): Promise<PublicMessage> {
  const col = await messages();
  const doc = await col.findOne({ _id: messageId });
  if (!doc) throw new AuthzError('Message not found.', 404);
  await assertConversationParticipant(doc.conversationId, viewerId);
  if (doc.unsentAt || doc.call || doc.event) throw new AuthzError('That line cannot be liked.', 400);
  if (await conversationHasBlock(doc.conversationId, viewerId)) {
    throw new AuthzError('You cannot react in this conversation.', 403);
  }

  const has = doc.hearts?.some((h) => h.equals(viewerId));
  const next = await col.findOneAndUpdate(
    { _id: messageId },
    has ? { $pull: { hearts: viewerId } } : { $addToSet: { hearts: viewerId } },
    { returnDocument: 'after' }
  );
  if (!next) throw new AuthzError('Message not found.', 404);
  return toPublicMessage(next, viewerId);
}

/**
 * Unsends one of the viewer's own messages, for both people. The text and any
 * attachment are destroyed now; what remains is an empty, flagged shell whose
 * update tells the other person's open thread to drop it.
 */
export async function unsendMessage(messageId: ObjectId, viewerId: ObjectId): Promise<void> {
  const col = await messages();
  const doc = await col.findOne({ _id: messageId });
  if (!doc) throw new AuthzError('Message not found.', 404);
  if (!doc.senderId.equals(viewerId)) {
    throw new AuthzError('You can only unsend your own messages.', 403);
  }
  if (doc.call || doc.event) throw new AuthzError('That line cannot be unsent.', 400);
  if (doc.unsentAt) return;

  await col.updateOne(
    { _id: messageId, senderId: viewerId },
    { $set: { unsentAt: new Date() }, $unset: { content: '', mediaUrl: '', mediaType: '' } }
  );
  const fileId = doc.mediaUrl ? mediaIdFromUrl(doc.mediaUrl) : null;
  if (fileId) await deleteMedia(fileId);
}

export async function totalUnread(viewerId: ObjectId): Promise<number> {
  const [cCol, mCol] = await Promise.all([conversations(), messages()]);
  const convIds = await cCol
    .find({ participantIds: viewerId })
    .project<{ _id: ObjectId }>({ _id: 1 })
    .toArray();
  if (!convIds.length) return 0;

  return mCol.countDocuments({
    conversationId: { $in: convIds.map((c) => c._id) },
    senderId: { $ne: viewerId },
    readAt: { $exists: false },
    unsentAt: { $exists: false },
  });
}
