'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireUserId } from '@/lib/auth/guards';
import {
  mediaUrlSchema, profileCreateSchema, profileUpdateSchema, usernameSchema,
} from '@/lib/validation/schemas';
import {
  createProfile, getOwnProfile, isUsernameAvailable, updateProfile,
} from '@/lib/db/repositories/profiles';
import { guarded, ok, fail, type ActionResult } from './_result';

function fromForm(formData: FormData) {
  const tagsRaw = String(formData.get('tags') ?? '');
  return {
    username: String(formData.get('username') ?? ''),
    displayName: String(formData.get('displayName') ?? ''),
    bio: String(formData.get('bio') ?? ''),
    themePreset: String(formData.get('themePreset') ?? 'minimal'),
    accentColor: String(formData.get('accentColor') ?? '') || null,
    tags: tagsRaw.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean),
  };
}

export async function createProfileAction(
  _prev: ActionResult<{ username: string }> | null,
  formData: FormData
): Promise<ActionResult<{ username: string }>> {
  return guarded(async () => {
    const userId = await requireUserId();

    if (await getOwnProfile(userId)) {
      return fail('You already have a profile.');
    }

    const parsed = profileCreateSchema.safeParse(fromForm(formData));
    if (!parsed.success) {
      const first = parsed.error.errors[0];
      return fail(first.message, String(first.path[0]));
    }

    const profile = await createProfile(userId, {
      username: parsed.data.username,
      displayName: parsed.data.displayName,
      ...(parsed.data.bio ? { bio: parsed.data.bio } : {}),
      themePreset: parsed.data.themePreset,
      accentColor: parsed.data.accentColor ?? null,
      tags: parsed.data.tags,
    });

    revalidatePath('/feed');
    return ok({ username: profile.username });
  });
}

export async function updateProfileAction(
  _prev: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  return guarded(async () => {
    const userId = await requireUserId();

    const parsed = profileUpdateSchema.safeParse(fromForm(formData));
    if (!parsed.success) {
      const first = parsed.error.errors[0];
      return fail(first.message, String(first.path[0]));
    }

    // Empty strings mean "clear this", not "set to empty".
    const patch: Record<string, unknown> = { ...parsed.data };
    if (patch.bio === '') patch.bio = null;
    if (!patch.accentColor) patch.accentColor = null;

    await updateProfile(userId, patch);

    revalidatePath('/settings');
    revalidatePath('/feed');
    return ok();
  });
}

export async function setProfileMediaAction(
  field: 'avatarUrl' | 'bannerUrl',
  url: string | null
): Promise<ActionResult> {
  return guarded(async () => {
    const userId = await requireUserId();
    const parsed = mediaUrlSchema.nullable().safeParse(url);
    if (!parsed.success) return fail('Invalid image.');

    await updateProfile(userId, { [field]: parsed.data });
    revalidatePath('/settings');
    return ok();
  });
}

/** Live availability check for the signup form. */
export async function checkUsernameAction(raw: string): Promise<{ available: boolean; reason?: string }> {
  const parsed = usernameSchema.safeParse(raw);
  if (!parsed.success) {
    return { available: false, reason: parsed.error.errors[0]?.message };
  }
  return { available: await isUsernameAvailable(parsed.data) };
}
