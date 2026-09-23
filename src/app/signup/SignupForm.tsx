'use client';

import Link from 'next/link';
import { useFormState } from 'react-dom';
import { signUpAction } from '@/app/actions/auth';
import { Banner, Field, Input, SubmitButton } from '@/components/ui/primitives';

/**
 * `emailOn` says whether the server can actually send mail. Without it the
 * account still works — unverified accounts can sign in — so the success
 * message points there instead of at an inbox that will stay empty.
 */
export function SignupForm({ emailOn }: { emailOn: boolean }) {
  const [state, formAction] = useFormState(signUpAction, null);

  if (state?.ok && !emailOn) {
    return (
      <div className="flex flex-col gap-4">
        <Banner kind="success">Your account is ready.</Banner>
        <Link
          href="/login"
          className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-ink px-5 text-sm font-medium text-bg"
        >
          Sign in
        </Link>
      </div>
    );
  }

  if (state?.ok) {
    return (
      <Banner kind="success">
        Check your email for a confirmation link. It works for 24 hours.
        <br />
        <span className="mt-1 block text-xs opacity-80">
          Nothing arrived? Check spam, or sign up again to resend.
        </span>
      </Banner>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <Field label="Email" error={state?.ok === false && state.field === 'email' ? state.error : undefined}>
        <Input name="email" type="email" autoComplete="email" required autoFocus />
      </Field>

      <Field
        label="Password"
        hint="At least 10 characters. Length matters more than symbols."
        error={state?.ok === false && state.field === 'password' ? state.error : undefined}
      >
        <Input name="password" type="password" autoComplete="new-password" required minLength={10} />
      </Field>

      {state && !state.ok && !state.field && <Banner kind="error">{state.error}</Banner>}

      <SubmitButton pendingLabel="Creating…">Create account</SubmitButton>
    </form>
  );
}
