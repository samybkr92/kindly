'use client';

import { useState, useTransition } from 'react';
import { useFormState } from 'react-dom';
import type { PublicProfile } from '@/lib/db/dto';
import { setProfileMediaAction, setThemeAction, updateProfileAction } from '@/app/actions/profile';
import { LIMITS, type ThemePreset } from '@/lib/validation/schemas';
import { ThemePicker } from '@/components/ThemePicker';
import { ProfilePhotos } from '@/components/media/ProfilePhotos';
import { OpenToPicker } from '@/components/OpenToPicker';
import { paintShell } from '@/components/ModeSwitch';
import { Banner, Field, Input, SubmitButton, Textarea } from '@/components/ui/primitives';

export function ProfileForm({ profile }: { profile: PublicProfile }) {
  const [state, formAction] = useFormState(updateProfileAction, null);
  const [theme, setTheme] = useState<ThemePreset>(profile.themePreset);
  const [themeError, setThemeError] = useState<string | null>(null);
  const [bio, setBio] = useState(profile.bio ?? '');
  const [, startTransition] = useTransition();

  // The mode applies on the tap: repaint the shell straight away, then save.
  // The server re-renders the layout in the new mode; on failure, put the old
  // one back.
  function pickTheme(next: ThemePreset) {
    const previous = theme;
    setTheme(next);
    setThemeError(null);
    paintShell(next);
    startTransition(async () => {
      const res = await setThemeAction(next);
      if (!res.ok) {
        setTheme(previous);
        paintShell(previous);
        setThemeError(res.error);
      }
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="k-card p-4 sm:p-5">
        <ThemePicker name="_themePicker" value={theme} onChange={pickTheme} />
        {themeError && <p role="alert" className="mt-2 text-xs text-red-500">{themeError}</p>}
      </section>

      <ProfilePhotos
        avatarUrl={profile.avatarUrl}
        bannerUrl={profile.bannerUrl}
        displayName={profile.displayName}
        onSave={(field, url) => setProfileMediaAction(field, url)}
      />

      <section className="k-card p-4 sm:p-5">
        <OpenToPicker initial={profile.openTo} />
      </section>

      <form action={formAction} className="flex flex-col gap-5">
        <Field
          label="Username"
          error={state?.ok === false && state.field === 'username' ? state.error : undefined}
        >
          <Input
            name="username"
            defaultValue={profile.username}
            maxLength={LIMITS.username.max}
            required
          />
        </Field>

        <Field label="Display name">
          <Input
            name="displayName"
            defaultValue={profile.displayName}
            maxLength={LIMITS.displayName.max}
            required
          />
        </Field>

        <div className="flex gap-3">
          <div className="w-32 flex-none">
            <Field label="Pronouns">
              <Input
                name="pronouns"
                defaultValue={profile.pronouns ?? ''}
                maxLength={LIMITS.pronouns}
                placeholder="she/her"
              />
            </Field>
          </div>
          <div className="min-w-0 flex-1">
            <Field label="Location">
              <Input
                name="location"
                defaultValue={profile.location ?? ''}
                maxLength={LIMITS.location}
                placeholder="Algiers"
              />
            </Field>
          </div>
        </div>

        <Field label="Bio" hint={`${bio.length}/${LIMITS.bio}`}>
          <Textarea
            name="bio"
            rows={3}
            maxLength={LIMITS.bio}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
          />
        </Field>

        <Field label="Interests" hint="Comma separated, up to 12.">
          <Input name="tags" defaultValue={profile.tags.join(', ')} />
        </Field>

        {/* The mode is saved by the picker above; it rides along here only so
            this form's save never resets it. */}
        <input type="hidden" name="themePreset" value={theme} />

        {state?.ok && <Banner kind="success">Saved.</Banner>}
        {state && !state.ok && <Banner kind="error">{state.error}</Banner>}

        <SubmitButton pendingLabel="Saving…">Save changes</SubmitButton>
      </form>
    </div>
  );
}
