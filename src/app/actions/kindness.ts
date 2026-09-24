'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireUserId } from '@/lib/auth/guards';
import { consumeRateLimit } from '@/lib/auth/rate-limit';
import { toObjectId } from '@/lib/db/dto';
import {
  deleteKindWord, kindWordAccess, setKindWordStatus, writeKindWord,
} from '@/lib/db/repositories/kindwords';
import { setNote, setOpenTo, togglePin } from '@/lib/db/repositories/profile-extras';
import { KIND_WORD_MAX, NOTE_MAX, OPEN_TO, OPEN_TO_MAX } from '@/lib/validation/schemas';
import { guarded, ok, fail, type ActionResult } from './_result';
import { notifyKindWord } from '@/lib/db/repositories/notifications';

/**
 * Kind words, Open to, notes and pins — the personal layer of a profile.
 * Every rule that matters (who may write, who may approve, what may be pinned)
 * is enforced again in the repository; these validate and rate-limit.
 */

// ---- Kind words -----------------------------------------------------------

const kindWordText = z
  .string()
  .trim()
  .min(3, 'Say a little more — at least a few words.')
  .max(KIND_WORD_MAX, `At most ${KIND_WORD_MAX} characters.`);

export async function kindWordAccessAction(
  toId: string
): Promise<ActionResult<{ allowed: boolean; existing: string | null }>> {
  return guarded(async () => {
    const userId = await requireUserId();
    const to = toObjectId(toId);
    if (!to) return fail('Profile not found.');
    return ok(await kindWordAccess(userId, to));
  });
}

export async function writeKindWordAction(toId: string, text: string): Promise<ActionResult> {
  return guarded(async () => {
    const userId = await requireUserId();
    await consumeRateLimit('kindword', userId.toHexString());
    const to = toObjectId(toId);
    const parsed = kindWordText.safeParse(text);
    if (!to) return fail('Profile not found.');
    if (!parsed.success) return fail(parsed.error.errors[0].message);
    await writeKindWord(userId, to, parsed.data);
    notifyKindWord(userId, to);
    return ok();
  });
}

export async function setKindWordStatusAction(id: string, status: 'shown' | 'hidden'): Promise<ActionResult> {
  return guarded(async () => {
    const userId = await requireUserId();
    const kid = toObjectId(id);
    if (!kid || (status !== 'shown' && status !== 'hidden')) return fail('Not found.');
    await setKindWordStatus(kid, userId, status);
    revalidatePath('/activity');
    return ok();
  });
}

export async function deleteKindWordAction(id: string): Promise<ActionResult> {
  return guarded(async () => {
    const userId = await requireUserId();
    const kid = toObjectId(id);
    if (!kid) return fail('Not found.');
    await deleteKindWord(kid, userId);
    revalidatePath('/activity');
    return ok();
  });
}

// ---- Open to --------------------------------------------------------------

export async function setOpenToAction(values: string[]): Promise<ActionResult> {
  return guarded(async () => {
    const userId = await requireUserId();
    const parsed = z.array(z.enum(OPEN_TO)).max(OPEN_TO_MAX, `Pick up to ${OPEN_TO_MAX}.`).safeParse(values);
    if (!parsed.success) return fail(parsed.error.errors[0].message);
    await setOpenTo(userId, parsed.data);
    revalidatePath('/settings');
    return ok();
  });
}

// ---- Notes ----------------------------------------------------------------

export async function setNoteAction(text: string | null): Promise<ActionResult> {
  return guarded(async () => {
    const userId = await requireUserId();
    await consumeRateLimit('note', userId.toHexString());
    const parsed = z.string().trim().max(NOTE_MAX, `At most ${NOTE_MAX} characters.`).nullable().safeParse(text);
    if (!parsed.success) return fail(parsed.error.errors[0].message);
    await setNote(userId, parsed.data || null);
    revalidatePath('/messages');
    return ok();
  });
}

// ---- Pins -----------------------------------------------------------------

export async function togglePinAction(postId: string): Promise<ActionResult<{ pinned: boolean }>> {
  return guarded(async () => {
    const userId = await requireUserId();
    const id = toObjectId(postId);
    if (!id) return fail('Post not found.');
    const pinned = await togglePin(userId, id);
    return ok({ pinned });
  });
}
