'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireUserId } from '@/lib/auth/guards';
import { consumeRateLimit } from '@/lib/auth/rate-limit';
import {
  commentSchema, mediaUrlSchema, postCreateSchema, repostSchema,
} from '@/lib/validation/schemas';
import { toObjectId } from '@/lib/db/dto';
import {
  addComment, createPost, deleteComment, deletePost, toggleLike, toggleRepost,
} from '@/lib/db/repositories/posts';
import { guarded, ok, fail, type ActionResult } from './_result';

export async function createPostAction(
  _prev: ActionResult<{ id: string }> | null,
  formData: FormData
): Promise<ActionResult<{ id: string }>> {
  return guarded(async () => {
    const userId = await requireUserId();
    await consumeRateLimit('post', userId.toHexString());

    const tagsRaw = String(formData.get('tags') ?? '');
    const parsed = postCreateSchema.safeParse({
      caption: String(formData.get('caption') ?? ''),
      mediaUrl: String(formData.get('mediaUrl') ?? ''),
      mediaType: String(formData.get('mediaType') ?? ''),
      songUrl: String(formData.get('songUrl') ?? '') || null,
      tags: tagsRaw.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean),
    });
    if (!parsed.success) {
      const first = parsed.error.errors[0];
      return fail(first.message, String(first.path[0]));
    }

    const id = await createPost(userId, {
      ...(parsed.data.caption ? { caption: parsed.data.caption } : {}),
      mediaUrl: parsed.data.mediaUrl,
      mediaType: parsed.data.mediaType,
      songUrl: parsed.data.songUrl ?? null,
      tags: parsed.data.tags,
    });

    revalidatePath('/feed');
    revalidatePath('/explore');
    return ok({ id });
  });
}

export async function deletePostAction(postId: string): Promise<ActionResult> {
  return guarded(async () => {
    const userId = await requireUserId();
    const id = toObjectId(postId);
    if (!id) return fail('Post not found.');

    await deletePost(id, userId);
    revalidatePath('/feed');
    return ok();
  });
}

export async function toggleLikeAction(
  postId: string
): Promise<ActionResult<{ liked: boolean; count: number }>> {
  return guarded(async () => {
    const userId = await requireUserId();
    const id = toObjectId(postId);
    if (!id) return fail('Post not found.');
    return ok(await toggleLike(userId, id));
  });
}

export async function toggleRepostAction(
  postId: string,
  caption?: string
): Promise<ActionResult<{ reposted: boolean; count: number }>> {
  return guarded(async () => {
    const userId = await requireUserId();
    const parsed = repostSchema.safeParse({ postId, caption: caption ?? '' });
    if (!parsed.success) return fail(parsed.error.errors[0].message);

    const id = toObjectId(parsed.data.postId);
    if (!id) return fail('Post not found.');

    const result = await toggleRepost(userId, id, parsed.data.caption || undefined);
    revalidatePath('/feed');
    return ok(result);
  });
}

export async function addCommentAction(
  _prev: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  return guarded(async () => {
    const userId = await requireUserId();
    await consumeRateLimit('comment', userId.toHexString());

    const parsed = commentSchema.safeParse({
      postId: String(formData.get('postId') ?? ''),
      content: String(formData.get('content') ?? ''),
    });
    if (!parsed.success) return fail(parsed.error.errors[0].message);

    const id = toObjectId(parsed.data.postId);
    if (!id) return fail('Post not found.');

    await addComment(userId, id, parsed.data.content);
    revalidatePath(`/p/${parsed.data.postId}`);
    return ok();
  });
}

export async function deleteCommentAction(commentId: string): Promise<ActionResult> {
  return guarded(async () => {
    const userId = await requireUserId();
    const id = toObjectId(commentId);
    if (!id) return fail('Comment not found.');

    await deleteComment(userId, id);
    return ok();
  });
}

export async function createStoryAction(
  _prev: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  return guarded(async () => {
    const userId = await requireUserId();
    await consumeRateLimit('post', userId.toHexString());

    const parsed = z
      .object({ mediaUrl: mediaUrlSchema, mediaType: z.enum(['image', 'video']) })
      .safeParse({
        mediaUrl: String(formData.get('mediaUrl') ?? ''),
        mediaType: String(formData.get('mediaType') ?? ''),
      });
    if (!parsed.success) return fail('Choose a photo or video first.');

    const { createStory } = await import('@/lib/db/repositories/stories');
    await createStory(userId, parsed.data);

    revalidatePath('/feed');
    return ok();
  });
}
