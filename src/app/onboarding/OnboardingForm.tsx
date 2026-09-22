'use client';

import { useEffect, useState } from 'react';
import { useFormState } from 'react-dom';
import { useRouter } from 'next/navigation';
import { createProfileAction } from '@/app/actions/profile';
import { checkUsernameAction } from '@/app/actions/profile';
import { LIMITS, type ThemePreset } from '@/lib/validation/schemas';
import { ThemePicker } from '@/components/ThemePicker';
import { Banner, Field, Input, SubmitButton, Textarea } from '@/components/ui/primitives';

export function OnboardingForm() {
  const router = useRouter();
  const [state, formAction] = useFormState(createProfileAction, null);
  const [theme, setTheme] = useState<ThemePreset>('dark');
  const [username, setUsername] = useState('');
  const [availability, setAvailability] = useState<{ available: boolean; reason?: string } | null>(null);
  const [bio, setBio] = useState('');

  useEffect(() => {
    if (state?.ok) router.push(`/u/${state.data.username}`);
  }, [state, router]);

  // Debounced so typing a name does not fire a request per keystroke.
  useEffect(() => {
    if (username.length < 3) { setAvailability(null); return; }
    const t = setTimeout(async () => setAvailability(await checkUsernameAction(username)), 400);
    return () => clearTimeout(t);
  }, [username]);

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <Field
        label="Username"
        hint="Lowercase letters, numbers and underscores."
        error={
          state?.ok === false && state.field === 'username'
            ? state.error
            : availability && !availability.available
              ? (availability.reason ?? 'That username is taken.')
              : undefined
        }
      >
        <Input
          name="username"
          required
          autoFocus
          minLength={LIMITS.username.min}
          maxLength={LIMITS.username.max}
          value={username}
          onChange={(e) => setUsername(e.target.value.toLowerCase())}
        />
      </Field>
      {availability?.available && <p className="-mt-3 text-xs text-green-600">That one&rsquo;s free.</p>}

      <Field label="Display name" error={state?.ok === false && state.field === 'displayName' ? state.error : undefined}>
        <Input name="displayName" required maxLength={LIMITS.displayName.max} />
      </Field>

      <Field label="Bio" hint={`${bio.length}/${LIMITS.bio}`}>
        <Textarea
          name="bio"
          rows={3}
          maxLength={LIMITS.bio}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          placeholder="What are you into? What are you making?"
        />
      </Field>

      <Field label="Interests" hint="Comma separated, up to 12. These are how people find you.">
        <Input name="tags" placeholder="film photography, bread, second-hand books" />
      </Field>

      <input type="hidden" name="themePreset" value={theme} />
      <ThemePicker value={theme} onChange={setTheme} name="_themePicker" />

      {state && !state.ok && !state.field && <Banner kind="error">{state.error}</Banner>}

      <SubmitButton pendingLabel="Creating…" disabled={availability?.available === false}>
        Create my profile
      </SubmitButton>
    </form>
  );
}
