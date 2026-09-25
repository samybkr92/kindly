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

  if (state?.ok) {
    const devUrl = state.data?.devUrl;
    return (
      <div className="flex flex-col gap-4">
        <Banner kind="success">
          Your account has been created! Check your email for a confirmation link.
        </Banner>
        {devUrl && (
          <a
            href={devUrl}
            className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-accent px-5 text-sm font-bold text-bg transition-transform active:scale-95 text-center"
          >
            Click here to verify your email address
          </a>
        )}
        <Link
          href="/login"
          className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-ink px-5 text-sm font-semibold text-bg text-center"
        >
          Sign in to your account
        </Link>
      </div>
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
