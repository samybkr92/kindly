'use client';

import { useFormState } from 'react-dom';
import { requestPasswordResetAction } from '@/app/actions/auth';
import { Banner, Field, Input, SubmitButton } from '@/components/ui/primitives';

export function ForgotForm() {
  const [state, formAction] = useFormState(requestPasswordResetAction, null);

  if (state?.ok) {
    const devUrl = state.data?.devUrl;
    return (
      <div className="flex flex-col gap-4">
        <Banner kind="success">
          If there&rsquo;s an account for that email, a reset link is on its way. It works for one hour
          — check spam if it doesn&rsquo;t show up.
        </Banner>
        {devUrl && (
          <a
            href={devUrl}
            className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-accent px-5 text-sm font-bold text-bg transition-transform active:scale-95 text-center"
          >
            Click here to reset your password
          </a>
        )}
      </div>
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
