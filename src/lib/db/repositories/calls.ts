import 'server-only';
import { ObjectId } from 'mongodb';
import { callSignals, conversations, profiles } from '../collections';
import { AuthzError, assertConversationParticipant, conversationHasBlock } from '@/lib/auth/guards';
import type { CallSignalKind } from '@/lib/validation/schemas';

/**
 * WebRTC signalling for 1:1 calls: offers, answers, ICE candidates and the
 * ring / accept / decline / end handshake, relayed through a short-lived
 * collection that the recipient watches (api/calls/stream). The server never
 * sees audio or video — those flow peer to peer; this only introduces them.
 *
 * Only a participant can signal into a conversation, a block stops a call
 * from starting, and the recipient is always the OTHER participant — the
 * caller cannot aim a signal at anyone else.
 */
export async function sendSignal(
  fromId: ObjectId,
  input: {
    conversationId: ObjectId;
    callId: string;
    kind: CallSignalKind;
    media: 'audio' | 'video';
    payload?: string;
  }
): Promise<void> {
  await assertConversationParticipant(input.conversationId, fromId);
  if ((input.kind === 'ring' || input.kind === 'typing') && (await conversationHasBlock(input.conversationId, fromId))) {
    throw new AuthzError('You cannot call in this conversation.', 403);
  }

  const [cCol, pCol, sCol] = await Promise.all([conversations(), profiles(), callSignals()]);
  const [conv, me] = await Promise.all([
    cCol.findOne({ _id: input.conversationId }, { projection: { participantIds: 1 } }),
    pCol.findOne({ _id: fromId }, { projection: { username: 1, displayName: 1, avatarUrl: 1 } }),
  ]);
  const toId = conv?.participantIds.find((p) => !p.equals(fromId));
  if (!toId || !me) throw new AuthzError('Conversation not found.', 404);

  const now = new Date();
  await sCol.insertOne({
    _id: new ObjectId(),
    callId: input.callId,
    conversationId: input.conversationId,
    fromId,
    toId,
    kind: input.kind,
    media: input.media,
    ...(input.payload ? { payload: input.payload } : {}),
    from: { username: me.username, displayName: me.displayName, avatarUrl: me.avatarUrl ?? null },
    createdAt: now,
    expiresAt: new Date(now.getTime() + 120_000),
  });
}
