'use client';

import { useFormState } from 'react-dom';
import { requestPasswordResetAction } from '@/app/actions/auth';
import { Banner, Field, Input, SubmitButton } from '@/components/ui/primitives';

export function ForgotForm() {
  const [state, formAction] = useFormState(requestPasswordResetAction, null);

  if (state?.ok) {
    return (
      <Banner kind="success">
        If there&rsquo;s an account for that email, a reset link is on its way. It works for one hour
        — check spam if it doesn&rsquo;t show up.
      </Banner>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <Field label="Email" error={state?.ok === false ? state.error : undefined}>
        <Input name="email" type="email" autoComplete="email" required autoFocus />
      </Field>
      <SubmitButton pendingLabel="Sending…">Send reset link</SubmitButton>
    </form>
  );
}
