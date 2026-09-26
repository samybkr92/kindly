'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireUserId } from '@/lib/auth/guards';
import { consumeRateLimit } from '@/lib/auth/rate-limit';
import { toObjectId, type PublicMessage } from '@/lib/db/dto';
import {
  logCall, markConversationRead, sendMessage, sendStoryReply, setConversationVibe, startConversation, toggleMessageHeart, unsendMessage,
} from '@/lib/db/repositories/messages';
import { resolveMessageMedia } from '@/lib/media/storage';
import { CALL_MEDIA, CALL_STATUS, LIMITS, VIBE_IDS, messageSchema } from '@/lib/validation/schemas';
import { VIBES } from '@/lib/chat/vibes';
import { guarded, ok, fail, type ActionResult } from './_result';
import { notifyMessage } from '@/lib/db/repositories/notifications';
import { canMessage } from '@/lib/db/repositories/settings';

export async function startConversationAction(
  otherUserId: string
): Promise<ActionResult<{ conversationId: string }>> {
  return guarded(async () => {
    const userId = await requireUserId();
    const other = toObjectId(otherUserId);
    if (!other) return fail('User not found.');
    if (!(await canMessage(userId, other))) {
      return fail('They only get messages from people they follow.');
    }

    const conversationId = await startConversation(userId, other);
    revalidatePath('/messages');
    return ok({ conversationId });
  });
}

export async function sendMessageAction(
  _prev: ActionResult<PublicMessage> | null,
  formData: FormData
): Promise<ActionResult<PublicMessage>> {
  return guarded(async () => {
    const userId = await requireUserId();
    await consumeRateLimit('message', userId.toHexString());

    const parsed = messageSchema.safeParse({
      conversationId: String(formData.get('conversationId') ?? ''),
      content: String(formData.get('content') ?? '') || undefined,
      mediaUrl: String(formData.get('mediaUrl') ?? '') || undefined,
    });
    if (!parsed.success) return fail(parsed.error.errors[0].message);

    const convId = toObjectId(parsed.data.conversationId);
    if (!convId) return fail('Conversation not found.');

    // An attachment must be the sender's own upload made for this very
    // conversation; its type comes from the stored bytes.
    let mediaType: 'image' | 'video' | undefined;
    if (parsed.data.mediaUrl) {
      const real = await resolveMessageMedia(parsed.data.mediaUrl, userId.toHexString(), convId.toHexString());
      if (!real) return fail('That attachment could not be sent. Try uploading it again.');
      mediaType = real;
    }

    const message = await sendMessage(userId, convId, {
      ...(parsed.data.content ? { content: parsed.data.content } : {}),
      ...(parsed.data.mediaUrl ? { mediaUrl: parsed.data.mediaUrl, mediaType } : {}),
    });

    revalidatePath('/messages');
    notifyMessage(
      userId,
      convId,
      message.content ?? (message.mediaType === 'video' ? 'Sent a video' : 'Sent a photo')
    );
    return ok(message);
  });
}

export async function markReadAction(conversationId: string): Promise<ActionResult<{ marked: number }>> {
  return guarded(async () => {
    const userId = await requireUserId();
    const id = toObjectId(conversationId);
    if (!id) return fail('Conversation not found.');

    const marked = await markConversationRead(id, userId);
    return ok({ marked });
  });
}

/** Reply (or react) to a story; it lands in your thread with its author. */
export async function replyToStoryAction(
  storyId: string,
  text: string
): Promise<ActionResult<{ conversationId: string }>> {
  return guarded(async () => {
    const userId = await requireUserId();
    await consumeRateLimit('message', userId.toHexString());
    const id = toObjectId(storyId);
    const parsed = z.string().trim().min(1, 'Write something first.').max(LIMITS.message).safeParse(text);
    if (!id) return fail('That story has ended.');
    if (!parsed.success) return fail(parsed.error.errors[0].message);
    const { conversationId } = await sendStoryReply(userId, id, parsed.data);
    notifyMessage(userId, toObjectId(conversationId)!, `Replied to your story: ${parsed.data}`);
    revalidatePath('/messages');
    return ok({ conversationId });
  });
}

/** Double-tap a message to heart it; again to take it back. */
export async function toggleMessageHeartAction(messageId: string): Promise<ActionResult<PublicMessage>> {
  return guarded(async () => {
    const userId = await requireUserId();
    await consumeRateLimit('message', userId.toHexString());
    const id = toObjectId(messageId);
    if (!id) return fail('Message not found.');
    return ok(await toggleMessageHeart(id, userId));
  });
}

/** Unsends one of your own messages, for both people. */
export async function unsendMessageAction(messageId: string): Promise<ActionResult> {
  return guarded(async () => {
    const userId = await requireUserId();
    const id = toObjectId(messageId);
    if (!id) return fail('Message not found.');
    await unsendMessage(id, userId);
    revalidatePath('/messages');
    return ok();
  });
}

export async function loadOlderMessagesAction(
  conversationId: string,
  beforeIso: string
): Promise<ActionResult<PublicMessage[]>> {
  return guarded(async () => {
    const userId = await requireUserId();
    const id = toObjectId(conversationId);
    if (!id) return fail('Conversation not found.');

    const before = z.coerce.date().safeParse(beforeIso);
    if (!before.success) return fail('Invalid cursor.');

    const { listMessages } = await import('@/lib/db/repositories/messages');
    return ok(await listMessages(id, userId, before.data));
  });
}

/** Changes a conversation's vibe (either participant may). */
export async function setVibeAction(
  conversationId: string,
  vibe: string
): Promise<ActionResult<PublicMessage>> {
  return guarded(async () => {
    const userId = await requireUserId();
    await consumeRateLimit('message', userId.toHexString());
    const id = toObjectId(conversationId);
    const parsed = z.enum(VIBE_IDS).safeParse(vibe);
    if (!id || !parsed.success) return fail('Unknown vibe.');
    const line = await setConversationVibe(id, userId, parsed.data, VIBES[parsed.data].name);
    revalidatePath('/messages');
    return ok(line);
  });
}

const callLogSchema = z.object({
  media: z.enum(CALL_MEDIA),
  status: z.enum(CALL_STATUS),
  durationSec: z.number().int().min(0).max(4 * 3600).optional(),
});

/** Writes a call's line into the thread; called once, by the caller. */
export async function logCallAction(
  conversationId: string,
  call: { media: string; status: string; durationSec?: number }
): Promise<ActionResult<PublicMessage>> {
  return guarded(async () => {
    const userId = await requireUserId();
    const id = toObjectId(conversationId);
    const parsed = callLogSchema.safeParse(call);
    if (!id || !parsed.success) return fail('Invalid call.');
    const line = await logCall(id, userId, parsed.data);
    revalidatePath('/messages');
    return ok(line);
  });
}

export async function deleteConversationAction(conversationId: string): Promise<ActionResult> {
  return guarded(async () => {
    const userId = await requireUserId();
    const id = toObjectId(conversationId);
    if (!id) return fail('Conversation not found.');
    const { deleteConversation } = await import('@/lib/db/repositories/messages');
    await deleteConversation(id, userId);
    revalidatePath('/messages');
    return ok();
  });
}
