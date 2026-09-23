'use client';

import Link from 'next/link';
import { useFormState } from 'react-dom';
import { resetPasswordAction } from '@/app/actions/auth';
import { Banner, Field, Input, SubmitButton } from '@/components/ui/primitives';

export function ResetForm({ token }: { token: string }) {
  const [state, formAction] = useFormState(resetPasswordAction, null);

  if (state?.ok) {
    return (
      <div className="flex flex-col gap-4">
        <Banner kind="success">Done — your password is changed.</Banner>
        <Link
          href="/login"
          className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-ink px-5 text-sm font-medium text-bg"
        >
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="token" value={token} />
      <Field
        label="New password"
        error={state?.ok === false && state.field === 'password' ? state.error : undefined}
      >
        <Input name="password" type="password" autoComplete="new-password" required minLength={10} autoFocus />
      </Field>
      {state && !state.ok && state.field !== 'password' && (
        <Banner kind="error">
          {state.error} <Link href="/forgot" className="underline">New link</Link>
        </Banner>
      )}
      <SubmitButton pendingLabel="Saving…">Save new password</SubmitButton>
    </form>
  );
}
