'use client';

import Link from 'next/link';
import { useTransition } from 'react';
import { useFormState } from 'react-dom';
import type { PublicBoard } from '@/lib/db/dto';
import { createBoardAction, deleteBoardAction } from '@/app/actions/social';
import { LIMITS } from '@/lib/validation/schemas';
import { Banner, Card, Empty, Input, SubmitButton } from '@/components/ui/primitives';

export function BoardsEditor({ boards }: { boards: PublicBoard[] }) {
  const [state, formAction] = useFormState(createBoardAction, null);
  const [, startTransition] = useTransition();

  return (
    <div className="flex flex-col gap-5">
      <form action={formAction} className="flex gap-2">
        <Input name="title" placeholder="New board name" maxLength={LIMITS.boardTitle} required />
        <SubmitButton>Create</SubmitButton>
      </form>
      {state && !state.ok && <Banner kind="error">{state.error}</Banner>}

      {boards.length === 0 ? (
        <Empty title="No boards yet" body="Boards group posts into themes — a mood, a project, a year." />
      ) : (
        <Card className="divide-y divide-line">
          {boards.map((b) => (
            <div key={b.id} className="flex items-center gap-3 p-3">
              <Link href={`/b/${b.id}`} className="min-w-0 flex-1">
                <p className="truncate font-display text-sm text-ink">{b.title}</p>
                <p className="text-xs text-muted">{b.postCount} saved</p>
              </Link>
              <button
                type="button"
                className="text-xs text-muted hover:text-red-600"
                onClick={() => {
                  if (!confirm(`Delete "${b.title}"? The posts stay, the board doesn't.`)) return;
                  startTransition(() => void deleteBoardAction(b.id));
                }}
              >
                Delete
              </button>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
