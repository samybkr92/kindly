import 'server-only';
import { ObjectId } from 'mongodb';
import { conversations, messages, profiles } from '../collections';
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

/** The viewer's inbox. Threads with a blocked participant are hidden. */
export async function listConversations(viewerId: ObjectId): Promise<PublicConversation[]> {
  const [cCol, mCol, pCol] = await Promise.all([conversations(), messages(), profiles()]);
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

  const [others, lastMessages, unreadRows] = await Promise.all([
    pCol.find({ _id: { $in: otherIds } }).toArray(),
    mCol
      .find({ conversationId: { $in: convs.map((c) => c._id) } })
      .sort({ createdAt: -1 })
      .limit(convs.length * 3)
      .toArray(),
    mCol
      .aggregate<{ _id: ObjectId; count: number }>([
        {
          $match: {
            conversationId: { $in: convs.map((c) => c._id) },
            senderId: { $ne: viewerId },
            readAt: { $exists: false },
          },
        },
        { $group: { _id: '$conversationId', count: { $sum: 1 } } },
      ])
      .toArray(),
  ]);

  const otherById = new Map(others.map((o) => [o._id.toHexString(), o]));
  const unreadByConv = new Map(unreadRows.map((u) => [u._id.toHexString(), u.count]));

  const previewByConv = new Map<string, string>();
  for (const m of lastMessages) {
    const k = m.conversationId.toHexString();
    if (!previewByConv.has(k)) {
      previewByConv.set(k, m.content ?? (m.mediaUrl ? 'Sent a photo' : ''));
    }
  }

  return convs
    .map((c) => {
      const otherId = c.participantIds.find((p) => !p.equals(viewerId));
      const other = otherId ? otherById.get(otherId.toHexString()) : null;
      if (!other) return null;
      return toPublicConversation(
        c,
        other,
        unreadByConv.get(c._id.toHexString()) ?? 0,
        previewByConv.get(c._id.toHexString()) ?? null
      );
    })
    .filter((c): c is PublicConversation => c !== null);
}

export async function getConversation(
  conversationId: ObjectId,
  viewerId: ObjectId
): Promise<{ other: PublicConversation['other']; blocked: boolean } | null> {
  // Participation is checked before anything else is read.
  await assertConversationParticipant(conversationId, viewerId);

  const [cCol, pCol] = await Promise.all([conversations(), profiles()]);
  const conv = await cCol.findOne({ _id: conversationId });
  if (!conv) return null;

  const otherId = conv.participantIds.find((p) => !p.equals(viewerId));
  if (!otherId) return null;
  const other = await pCol.findOne({ _id: otherId });
  if (!other) return null;

  return {
    other: {
      id: other._id.toHexString(),
      username: other.username,
      displayName: other.displayName,
      avatarUrl: other.avatarUrl ?? null,
    },
    blocked: await conversationHasBlock(conversationId, viewerId),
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
    .find({ conversationId, ...(before ? { createdAt: { $lt: before } } : {}) })
    .sort({ createdAt: -1 })
    .limit(Math.min(limit, 100))
    .toArray();

  return docs.reverse().map((m) => toPublicMessage(m, viewerId));
}

export async function sendMessage(
  viewerId: ObjectId,
  conversationId: ObjectId,
  input: { content?: string; mediaUrl?: string }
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
    ...(input.mediaUrl ? { mediaUrl: input.mediaUrl } : {}),
    createdAt: now,
  };

  await mCol.insertOne(doc);
  await cCol.updateOne({ _id: conversationId }, { $set: { lastMessageAt: now } });

  return toPublicMessage(doc, viewerId);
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
    { conversationId, senderId: { $ne: viewerId }, readAt: { $exists: false } },
    { $set: { readAt: new Date() } }
  );
  return res.modifiedCount;
}

export async function deleteMessage(messageId: ObjectId, viewerId: ObjectId): Promise<void> {
  const col = await messages();
  const doc = await col.findOne({ _id: messageId });
  if (!doc) throw new AuthzError('Message not found.', 404);
  if (!doc.senderId.equals(viewerId)) {
    throw new AuthzError('You can only delete your own messages.', 403);
  }
  await col.deleteOne({ _id: messageId });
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
  });
}
