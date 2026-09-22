'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireUserId } from '@/lib/auth/guards';
import { consumeRateLimit } from '@/lib/auth/rate-limit';
import { toObjectId, type PublicMessage } from '@/lib/db/dto';
import {
  deleteMessage, markConversationRead, sendMessage, startConversation,
} from '@/lib/db/repositories/messages';
import { messageSchema } from '@/lib/validation/schemas';
import { guarded, ok, fail, type ActionResult } from './_result';

export async function startConversationAction(
  otherUserId: string
): Promise<ActionResult<{ conversationId: string }>> {
  return guarded(async () => {
    const userId = await requireUserId();
    const other = toObjectId(otherUserId);
    if (!other) return fail('User not found.');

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

    const message = await sendMessage(userId, convId, {
      ...(parsed.data.content ? { content: parsed.data.content } : {}),
      ...(parsed.data.mediaUrl ? { mediaUrl: parsed.data.mediaUrl } : {}),
    });

    revalidatePath('/messages');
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

export async function deleteMessageAction(messageId: string): Promise<ActionResult> {
  return guarded(async () => {
    const userId = await requireUserId();
    const id = toObjectId(messageId);
    if (!id) return fail('Message not found.');
    await deleteMessage(id, userId);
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
