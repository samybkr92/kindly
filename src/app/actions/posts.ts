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
import { deleteMedia, mediaIdFromUrl, resolveOwnMedia } from '@/lib/media/storage';
import { guarded, ok, fail, type ActionResult } from './_result';
import { lookupSong } from '@/lib/music/itunes';
import type { Song } from '@/lib/music/types';
import { parseOverlays } from '@/lib/media/overlays';

/** The song picked in the music picker: only its id comes from the browser;
 *  everything else is fetched from the catalogue here. */
async function songFrom(formData: FormData): Promise<Song | null | 'missing'> {
  const id = String(formData.get('songId') ?? '').trim();
  if (!id) return null;
  return (await lookupSong(id).catch(() => null)) ?? 'missing';
}
import { notifyComment, notifyLike } from '@/lib/db/repositories/notifications';

export async function createPostAction(
  _prev: ActionResult<{ id: string }> | null,
  formData: FormData
): Promise<ActionResult<{ id: string }>> {
  return guarded(async () => {
    const userId = await requireUserId();
    await consumeRateLimit('post', userId.toHexString());

    const tagsRaw = String(formData.get('tags') ?? '');
    // One mediaUrl/mediaType pair per item, in carousel order.
    const urls = formData.getAll('mediaUrl').map(String);
    const types = formData.getAll('mediaType').map(String);
    const parsed = postCreateSchema.safeParse({
      caption: String(formData.get('caption') ?? ''),
      media: urls.map((url, i) => ({ url, type: types[i] ?? '' })),
      songUrl: String(formData.get('songUrl') ?? '') || null,
      tags: tagsRaw.split(',').flatMap((part) => {
        const hashtags = part.match(/#[\p{L}\p{N}_-]+/gu);
        return (hashtags ?? [part]).map((tag) => tag.trim().replace(/^#/, '').toLowerCase()).filter(Boolean);
      }),
    });
    if (!parsed.success) {
      const first = parsed.error.errors[0];
      return fail(first.message, String(first.path[0]));
    }

    // Only the author's own post uploads, typed by what the bytes really are.
    const media = await resolveOwnMedia(
      parsed.data.media.map((m) => m.url),
      userId.toHexString(),
      ['post']
    );
    if (!media) return fail('One of those files could not be attached. Try uploading it again.', 'media');

    const song = await songFrom(formData);
    if (song === 'missing') return fail('That song is not available any more. Pick another one.', 'song');

    const id = await createPost(userId, {
      ...(parsed.data.caption ? { caption: parsed.data.caption } : {}),
      media,
      songUrl: parsed.data.songUrl ?? null,
      song,
      tags: parsed.data.tags,
      overlays: parseOverlays(String(formData.get('overlays') ?? '')),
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

    const mediaUrls = await deletePost(id, userId);
    // The files go with the post. Failures are swallowed by deleteMedia: an
    // orphaned file is wasted space, not a reason to report the delete failed.
    await Promise.all(
      mediaUrls.map((url) => {
        const fileId = mediaIdFromUrl(url);
        return fileId ? deleteMedia(fileId) : undefined;
      })
    );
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
    const result = await toggleLike(userId, id);
    if (result.liked) notifyLike(userId, id);
    return ok(result);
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
    notifyComment(userId, id, parsed.data.content);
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
      .object({
        mediaUrl: mediaUrlSchema,
        mediaType: z.enum(['image', 'video']),
        songStartSec: z.coerce.number().int().min(0).max(30).default(0),
      })
      .safeParse({
        mediaUrl: String(formData.get('mediaUrl') ?? ''),
        mediaType: String(formData.get('mediaType') ?? ''),
        songStartSec: formData.get('songStartSec') ?? 0,
      });
    if (!parsed.success) return fail('Choose a photo or video first.');

    const [media] =
      (await resolveOwnMedia([parsed.data.mediaUrl], userId.toHexString(), ['story'])) ?? [];
    if (!media) return fail('That file could not be attached. Try uploading it again.');

    const song = await songFrom(formData);
    if (song === 'missing') return fail('That song is not available any more. Pick another one.');

    const { createStory } = await import('@/lib/db/repositories/stories');
    await createStory(userId, {
      mediaUrl: media.url,
      mediaType: media.type,
      song,
      songStartSec: parsed.data.songStartSec,
      overlays: parseOverlays(String(formData.get('overlays') ?? '')),
    });

    revalidatePath('/feed');
    return ok();
  });
}

export async function deleteStoryAction(storyId: string): Promise<ActionResult> {
  return guarded(async () => {
    const userId = await requireUserId();
    const id = toObjectId(storyId);
    if (!id) return fail('Story not found.');

    const { deleteStory } = await import('@/lib/db/repositories/stories');
    await deleteStory(id, userId);

    revalidatePath('/feed');
    revalidatePath('/archive');
    return ok();
  });
}
