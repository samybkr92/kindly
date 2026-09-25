'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireUserId } from '@/lib/auth/guards';
import {
  ABOUT_SECTIONS, aboutSectionSchemas, mediaUrlSchema, profileCreateSchema,
  profileUpdateSchema, THEME_PRESETS, usernameSchema, type AboutSection,
} from '@/lib/validation/schemas';
import {
  createProfile, getOwnProfile, isUsernameAvailable, updateProfile, updateProfileSection,
} from '@/lib/db/repositories/profiles';
import { guarded, ok, fail, type ActionResult } from './_result';

function fromForm(formData: FormData) {
  const tagsRaw = String(formData.get('tags') ?? '');
  return {
    username: String(formData.get('username') ?? ''),
    displayName: String(formData.get('displayName') ?? ''),
    bio: String(formData.get('bio') ?? ''),
    pronouns: String(formData.get('pronouns') ?? ''),
    location: String(formData.get('location') ?? ''),
    themePreset: String(formData.get('themePreset') ?? 'dark'),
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

/**
 * Switches the viewer's mode on its own, without the profile form: picking a
 * mode should take effect on the tap, not after scrolling down to "Save".
 * paintShell() on the client handles the instant repaint — no layout
 * revalidation needed here (that was causing a 2-3 second freeze on every tap).
 */
export async function setThemeAction(preset: string): Promise<ActionResult> {
  return guarded(async () => {
    const userId = await requireUserId();
    const parsed = z.enum(THEME_PRESETS).safeParse(preset);
    if (!parsed.success) return fail('Unknown mode.');

    await updateProfile(userId, { themePreset: parsed.data });
    // Only revalidate the profile page, not the entire layout tree.
    // The shell is already repainted client-side by paintShell().
    revalidatePath('/settings/profile');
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

/**
 * Saves one About section (hobbies, skills, languages, …) as a whole list.
 *
 * Called directly with structured data rather than a FormData post, because a
 * list of objects does not survive a flat form. Everything arriving here is
 * untrusted JSON, so the section name is checked against the allowlist and the
 * value is parsed by that section's schema before anything is written.
 */
export async function saveAboutSectionAction(
  section: string,
  value: unknown
): Promise<ActionResult<unknown[]>> {
  return guarded(async () => {
    const userId = await requireUserId();

    if (!(ABOUT_SECTIONS as readonly string[]).includes(section)) {
      return fail('Unknown section.');
    }
    const key = section as AboutSection;

    const parsed = aboutSectionSchemas[key].safeParse(value);
    if (!parsed.success) {
      const issue = parsed.error.errors[0];
      const row = typeof issue?.path[0] === 'number' ? ` (row ${issue.path[0] + 1})` : '';
      return fail(`${issue?.message ?? 'Check that section and try again.'}${row}`);
    }

    const stored = parsed.data as unknown[];
    await updateProfileSection(userId, key, stored);

    revalidatePath('/settings');
    revalidatePath('/u/[username]', 'page');
    // Handed back so the editor redraws from what was stored — duplicates
    // merged, whitespace trimmed — instead of showing rows that a reload
    // would quietly drop.
    return ok(stored);
  });
}
