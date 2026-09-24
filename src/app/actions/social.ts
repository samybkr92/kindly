'use server';

import { revalidatePath } from 'next/cache';
import { requireUserId } from '@/lib/auth/guards';
import { consumeRateLimit } from '@/lib/auth/rate-limit';
import { toObjectId } from '@/lib/db/dto';
import { blockUser, followUser, unblockUser, unfollowUser } from '@/lib/db/repositories/social';
import {
  addPostToBoard, boardsForPost, createAchievement, createBoard, deleteAchievement, deleteBoard, removePostFromBoard,
} from '@/lib/db/repositories/boards';
import { fileReport } from '@/lib/db/repositories/moderation';
import { achievementSchema, boardSchema, reportSchema } from '@/lib/validation/schemas';
import { guarded, ok, fail, type ActionResult } from './_result';

// ---------------------------------------------------------------------------
// Follow
// ---------------------------------------------------------------------------

export async function toggleFollowAction(
  targetId: string,
  currentlyFollowing: boolean
): Promise<ActionResult<{ following: boolean }>> {
  return guarded(async () => {
    const userId = await requireUserId();
    const id = toObjectId(targetId);
    if (!id) return fail('User not found.');

    if (currentlyFollowing) await unfollowUser(userId, id);
    else await followUser(userId, id);

    revalidatePath('/feed');
    return ok({ following: !currentlyFollowing });
  });
}

// ---------------------------------------------------------------------------
// Block — hides content both ways and severs follows
// ---------------------------------------------------------------------------

export async function blockUserAction(targetId: string): Promise<ActionResult> {
  return guarded(async () => {
    const userId = await requireUserId();
    const id = toObjectId(targetId);
    if (!id) return fail('User not found.');

    await blockUser(userId, id);
    revalidatePath('/feed');
    revalidatePath('/messages');
    revalidatePath('/settings/blocked');
    return ok();
  });
}

export async function unblockUserAction(targetId: string): Promise<ActionResult> {
  return guarded(async () => {
    const userId = await requireUserId();
    const id = toObjectId(targetId);
    if (!id) return fail('User not found.');

    await unblockUser(userId, id);
    revalidatePath('/settings/blocked');
    return ok();
  });
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

export async function reportAction(
  _prev: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  return guarded(async () => {
    const userId = await requireUserId();
    await consumeRateLimit('report', userId.toHexString());

    const userTarget = String(formData.get('reportedUserId') ?? '');
    const postTarget = String(formData.get('reportedPostId') ?? '');

    const parsed = reportSchema.safeParse({
      ...(userTarget ? { reportedUserId: userTarget } : {}),
      ...(postTarget ? { reportedPostId: postTarget } : {}),
      reason: String(formData.get('reason') ?? ''),
    });
    if (!parsed.success) return fail(parsed.error.errors[0].message);

    await fileReport(userId, {
      ...(parsed.data.reportedUserId ? { reportedUserId: toObjectId(parsed.data.reportedUserId)! } : {}),
      ...(parsed.data.reportedPostId ? { reportedPostId: toObjectId(parsed.data.reportedPostId)! } : {}),
      reason: parsed.data.reason,
    });

    return ok();
  });
}

// ---------------------------------------------------------------------------
// Boards
// ---------------------------------------------------------------------------

export async function createBoardAction(
  _prev: ActionResult<{ id: string }> | null,
  formData: FormData
): Promise<ActionResult<{ id: string }>> {
  return guarded(async () => {
    const userId = await requireUserId();
    const parsed = boardSchema.safeParse({
      title: String(formData.get('title') ?? ''),
      coverUrl: String(formData.get('coverUrl') ?? '') || null,
    });
    if (!parsed.success) return fail(parsed.error.errors[0].message);

    const id = await createBoard(userId, {
      title: parsed.data.title,
      coverUrl: parsed.data.coverUrl ?? null,
    });
    revalidatePath('/settings/boards');
    return ok({ id });
  });
}

/** The viewer's boards for the Save menu, each marked saved-or-not for this post. */
export async function myBoardsForPostAction(
  postId: string
): Promise<ActionResult<{ id: string; title: string; saved: boolean }[]>> {
  return guarded(async () => {
    const userId = await requireUserId();
    const p = toObjectId(postId);
    if (!p) return fail('Not found.');
    return ok(await boardsForPost(userId, p));
  });
}

/** Creates a board from the Save menu and saves the post into it in one go. */
export async function createBoardWithPostAction(
  title: string,
  postId: string
): Promise<ActionResult<{ id: string; title: string }>> {
  return guarded(async () => {
    const userId = await requireUserId();
    const parsed = boardSchema.safeParse({ title, coverUrl: null });
    if (!parsed.success) return fail(parsed.error.errors[0].message);
    const p = toObjectId(postId);
    if (!p) return fail('Not found.');

    const id = await createBoard(userId, { title: parsed.data.title, coverUrl: null });
    await addPostToBoard(userId, toObjectId(id)!, p);
    revalidatePath(`/b/${id}`);
    return ok({ id, title: parsed.data.title });
  });
}

export async function deleteBoardAction(boardId: string): Promise<ActionResult> {
  return guarded(async () => {
    const userId = await requireUserId();
    const id = toObjectId(boardId);
    if (!id) return fail('Board not found.');
    await deleteBoard(id, userId);
    revalidatePath('/settings/boards');
    return ok();
  });
}

export async function saveToBoardAction(
  boardId: string,
  postId: string,
  remove = false
): Promise<ActionResult> {
  return guarded(async () => {
    const userId = await requireUserId();
    const b = toObjectId(boardId);
    const p = toObjectId(postId);
    if (!b || !p) return fail('Not found.');

    if (remove) await removePostFromBoard(userId, b, p);
    else await addPostToBoard(userId, b, p);

    revalidatePath(`/b/${boardId}`);
    return ok();
  });
}

// ---------------------------------------------------------------------------
// Achievements
// ---------------------------------------------------------------------------

export async function createAchievementAction(
  _prev: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  return guarded(async () => {
    const userId = await requireUserId();
    const rawDate = String(formData.get('date') ?? '');

    const parsed = achievementSchema.safeParse({
      title: String(formData.get('title') ?? ''),
      description: String(formData.get('description') ?? ''),
      date: rawDate || undefined,
      icon: String(formData.get('icon') ?? '') || null,
    });
    if (!parsed.success) return fail(parsed.error.errors[0].message);

    await createAchievement(userId, {
      title: parsed.data.title,
      ...(parsed.data.description ? { description: parsed.data.description } : {}),
      date: parsed.data.date ?? null,
      icon: parsed.data.icon ?? null,
    });

    revalidatePath('/settings/timeline');
    return ok();
  });
}

export async function deleteAchievementAction(id: string): Promise<ActionResult> {
  return guarded(async () => {
    const userId = await requireUserId();
    const oid = toObjectId(id);
    if (!oid) return fail('Not found.');
    await deleteAchievement(oid, userId);
    revalidatePath('/settings/timeline');
    return ok();
  });
}
