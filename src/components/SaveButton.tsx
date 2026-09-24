'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import {
  createBoardWithPostAction, myBoardsForPostAction, saveToBoardAction,
} from '@/app/actions/social';
import { BookmarkIcon, CheckIcon } from './ui/icons';

type Board = { id: string; title: string; saved: boolean };

/**
 * Pinterest's Save: a bookmark that opens your boards, each ticked if the
 * post is already on it; tap to add or remove, or name a new board to create
 * it with the post already inside. The bookmark fills once the post is on
 * any board.
 */
export function SaveButton({ postId, className = '' }: { postId: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const [boards, setBoards] = useState<Board[] | null>(null);
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const box = useRef<HTMLDivElement>(null);

  // Close on an outside tap or Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  function toggleOpen() {
    const next = !open;
    setOpen(next);
    setError(null);
    if (next && boards === null) {
      startTransition(async () => {
        const res = await myBoardsForPostAction(postId);
        if (res.ok) setBoards(res.data);
        else setError(res.error);
      });
    }
  }

  function toggle(board: Board) {
    const saved = !board.saved;
    setBoards((all) => all?.map((b) => (b.id === board.id ? { ...b, saved } : b)) ?? null);
    startTransition(async () => {
      const res = await saveToBoardAction(board.id, postId, !saved);
      if (!res.ok) {
        setBoards((all) => all?.map((b) => (b.id === board.id ? { ...b, saved: !saved } : b)) ?? null);
        setError(res.error);
      }
    });
  }

  function create(e: React.FormEvent) {
    e.preventDefault();
    const name = title.trim();
    if (!name) return;
    startTransition(async () => {
      const res = await createBoardWithPostAction(name, postId);
      if (res.ok) {
        setBoards((all) => [{ id: res.data.id, title: res.data.title, saved: true }, ...(all ?? [])]);
        setTitle('');
      } else {
        setError(res.error);
      }
    });
  }

  const anySaved = boards?.some((b) => b.saved) ?? false;

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={toggleOpen}
        aria-expanded={open}
        aria-label={anySaved ? 'Saved — change boards' : 'Save to a board'}
        className={className}
      >
        <BookmarkIcon size={18} filled={anySaved} />
      </button>

      {open && (
        <div className="absolute bottom-full right-0 z-30 mb-2 w-64 overflow-hidden rounded-2xl bg-surface shadow-float">
          <p className="px-4 pb-1 pt-3 text-[13px] font-bold text-ink">Save to board</p>
          <ul className="max-h-56 overflow-y-auto py-1">
            {boards === null && <li className="px-4 py-2 text-sm text-muted">Loading…</li>}
            {boards?.length === 0 && <li className="px-4 py-2 text-sm text-muted">No boards yet — name one below.</li>}
            {boards?.map((b) => (
              <li key={b.id}>
                <button
                  type="button"
                  onClick={() => toggle(b)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm text-ink hover:bg-ink/5"
                >
                  <span className="truncate">{b.title}</span>
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                      b.saved ? 'bg-ink text-bg' : 'border border-line'
                    }`}
                  >
                    {b.saved && <CheckIcon size={11} />}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <form onSubmit={create} className="flex gap-2 border-t border-line p-2">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={60}
              placeholder="New board"
              aria-label="New board name"
              className="min-w-0 flex-1 rounded-full bg-ink/[0.06] px-3.5 py-2 text-[16px] text-ink placeholder:text-muted focus:outline-none"
            />
            <button
              type="submit"
              disabled={pending || !title.trim()}
              className="shrink-0 rounded-full bg-ink px-3.5 text-sm font-semibold text-bg disabled:opacity-40"
            >
              Add
            </button>
          </form>
          {error && <p role="alert" className="px-4 pb-3 text-xs text-red-500">{error}</p>}
        </div>
      )}
    </div>
  );
}
