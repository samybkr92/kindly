'use client';

import { useFormState } from 'react-dom';
import { reportAction } from '@/app/actions/social';
import { Banner, Button, Field, SubmitButton, Textarea } from './ui/primitives';

/**
 * Report a post or a user. The queue is admin-only; a reporter only ever sees
 * their own submissions.
 */
export function ReportDialog({
  postId,
  userId,
  subject,
  onClose,
}: {
  postId?: string;
  userId?: string;
  subject: string;
  onClose: () => void;
}) {
  const [state, formAction] = useFormState(reportAction, null);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Report ${subject}`}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        className="k-card w-full max-w-md bg-surface p-5"
        onClick={(e) => e.stopPropagation()}
      >
        {state?.ok ? (
          <div className="flex flex-col gap-4">
            <Banner kind="success">
              Thanks — this has been sent to moderation. We review every report.
            </Banner>
            <Button onClick={onClose}>Close</Button>
          </div>
        ) : (
          <form action={formAction} className="flex flex-col gap-4">
            <div>
              <h2 className="font-display text-lg text-ink">Report {subject}</h2>
              <p className="mt-1 text-sm text-muted">
                Tell us what&rsquo;s wrong. Reports are private and are not shared with the
                person you&rsquo;re reporting.
              </p>
            </div>

            {postId && <input type="hidden" name="reportedPostId" value={postId} />}
            {userId && <input type="hidden" name="reportedUserId" value={userId} />}

            <Field label="What's happening?">
              <Textarea name="reason" rows={4} required maxLength={1000} placeholder="Describe the problem…" />
            </Field>

            {state && !state.ok && <Banner kind="error">{state.error}</Banner>}

            <div className="flex gap-2">
              <SubmitButton pendingLabel="Sending…">Send report</SubmitButton>
              <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
