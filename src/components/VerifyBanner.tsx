'use client';

import { useState } from 'react';
import { useFormState, useFormStatus } from 'react-dom';
import { resendVerificationAction } from '@/app/actions/auth';
import { CloseIcon } from './ui/icons';

/**
 * Shown to accounts that have not confirmed their email.
 *
 * Sign-in is allowed without confirmation, so this is the pressure that
 * replaces a hard block. It is dismissible for the session — nagging someone
 * on every page of every visit trains them to ignore it.
 */
export function VerifyBanner({ email }: { email: string }) {
  const [state, formAction] = useFormState(resendVerificationAction, null);
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) return null;

  return (
    // One line on a phone: it is a reminder, not a wall.
    <div
      role="status"
      className="flex items-center gap-2 border-b border-line bg-accent/[0.08] py-1.5 pl-4 pr-1.5
                 text-[13px] text-ink"
    >
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden />
      {state?.ok ? (
        <span className="min-w-0 flex-1 truncate">
          Confirmation link generated.{' '}
          {state.data?.devUrl ? (
            <a href={state.data.devUrl} className="font-bold underline text-accent ml-1">
              Click here to confirm instantly
            </a>
          ) : (
            'Check your inbox and spam folder.'
          )}
        </span>
      ) : (
        <>
          <span className="min-w-0 flex-1 truncate">
            <span className="sm:hidden">Confirm your email</span>
            <span className="hidden sm:inline">Confirm your email so you can recover this account.</span>
          </span>
          <form action={formAction} className="shrink-0">
            <input type="hidden" name="email" value={email} />
            <ResendButton />
          </form>
        </>
      )}
      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted
                   hover:bg-ink/5 hover:text-ink"
        aria-label="Dismiss"
      >
        <CloseIcon size={15} />
      </button>
    </div>
  );
}

/** A text-weight action: the banner's one job should not look like a second nav. */
function ResendButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-full px-2.5 py-1 font-semibold text-accent hover:bg-accent/10 disabled:opacity-60"
    >
      {pending ? 'Sending…' : 'Resend link'}
    </button>
  );
}
