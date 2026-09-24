'use client';

import { useFormState } from 'react-dom';
import { signInAction } from '@/app/actions/auth';
import { Banner, Field, Input, SubmitButton } from '@/components/ui/primitives';

export function LoginForm({
  next,
  labels,
}: {
  next: string;
  /** In the viewer's language (the sign-in page is outside the app shell). */
  labels: { email: string; password: string; signIn: string; signingIn: string };
}) {
  const [state, formAction] = useFormState(signInAction, null);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />

      <Field label={labels.email}>
        <Input name="email" type="email" autoComplete="email" required autoFocus />
      </Field>

      <Field label={labels.password}>
        <Input name="password" type="password" autoComplete="current-password" required />
      </Field>

      {state && !state.ok && <Banner kind="error">{state.error}</Banner>}

      <SubmitButton pendingLabel={labels.signingIn}>{labels.signIn}</SubmitButton>
    </form>
  );
}
