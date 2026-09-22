'use client';

import { useState } from 'react';
import { useFormState } from 'react-dom';
import { resendVerificationAction } from '@/app/actions/auth';
import { SubmitButton } from './ui/primitives';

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
    <div
      role="status"
      className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line
                 bg-accent/10 px-4 py-2.5 text-[13px] text-ink"
    >
      {state?.ok ? (
        <span>Sent. Check your inbox &mdash; and your spam folder.</span>
      ) : (
        <>
          <span className="flex-1">
            Confirm your email so you can recover this account.
          </span>
          <form action={formAction}>
            <input type="hidden" name="email" value={email} />
            <SubmitButton size="sm" variant="ghost" pendingLabel="Sending…">
              Resend link
            </SubmitButton>
          </form>
        </>
      )}
      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="rounded-full px-2 py-1 text-muted hover:text-ink"
        aria-label="Dismiss"
      >
        Not now
      </button>
    </div>
  );
}
