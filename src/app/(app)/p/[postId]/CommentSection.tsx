'use client';

import { RichText } from '@/components/RichText';
import Link from 'next/link';
import { useEffect, useRef, useState, useTransition } from 'react';
import { useFormState } from 'react-dom';
import type { PublicComment } from '@/lib/db/dto';
import { addCommentAction, deleteCommentAction } from '@/app/actions/posts';
import { LIMITS } from '@/lib/validation/schemas';
import { Avatar, Input, SubmitButton } from '@/components/ui/primitives';

/**
 * Comments on a post.
 *
 * Delete shows for the comment's author and for the post owner — the post owner
 * needs it to moderate their own content, which is the same rule the server
 * enforces in deleteComment().
 */
export function CommentSection({
  postId,
  initial,
  signedIn,
}: {
  postId: string;
  initial: PublicComment[];
  signedIn: boolean;
}) {
  const [comments, setComments] = useState(initial);
  const [state, formAction] = useFormState(addCommentAction, null);
  const [, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);

  // The server revalidates the route, so a successful post arrives as fresh
  // props; clearing the field is all this needs to do.
  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  useEffect(() => {
    setComments(initial);
  }, [initial]);

  return (
    <section aria-label="Comments" className="flex flex-col gap-4">
      <h2 className="text-[13px] font-medium text-muted">
        {comments.length === 0
          ? 'No comments yet'
          : `${comments.length} comment${comments.length === 1 ? '' : 's'}`}
      </h2>

      {comments.length > 0 && (
        <ul className="flex flex-col gap-3.5">
          {comments.map((c) => (
            <li key={c.id} className="flex gap-2.5">
              <Link href={`/u/${c.author.username}`} className="shrink-0">
                <Avatar src={c.author.avatarUrl} name={c.author.displayName} size={32} />
              </Link>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <Link
                    href={`/u/${c.author.username}`}
                    className="font-display text-sm text-ink hover:underline"
                  >
                    {c.author.displayName}
                  </Link>
                  <time dateTime={c.createdAt} className="text-[11px] text-muted">
                    {new Date(c.createdAt).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </time>
                  {c.viewerCanDelete && (
                    <button
                      type="button"
                      className="ml-auto text-[11px] text-muted hover:text-ink"
                      onClick={() =>
                        startTransition(async () => {
                          const res = await deleteCommentAction(c.id);
                          if (res.ok) setComments((prev) => prev.filter((x) => x.id !== c.id));
                        })
                      }
                    >
                      Delete
                    </button>
                  )}
                </div>
                <p className="mt-0.5 whitespace-pre-wrap break-words text-sm text-ink">
                  <RichText text={c.content} />
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}

      {signedIn ? (
        <form ref={formRef} action={formAction} className="flex gap-2">
          <input type="hidden" name="postId" value={postId} />
          <Input
            name="content"
            placeholder="Say something kind&hellip;"
            maxLength={LIMITS.comment}
            required
            autoComplete="off"
          />
          <SubmitButton>Post</SubmitButton>
        </form>
      ) : (
        <p className="text-sm text-muted">
          <Link href="/login" className="text-ink underline">
            Sign in
          </Link>{' '}
          to comment.
        </p>
      )}

      {state && !state.ok && <p className="text-xs text-red-500">{state.error}</p>}
    </section>
  );
}
