'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import type { ProfileMini } from '@/lib/db/dto';
import { NOTE_MAX } from '@/lib/validation/schemas';
import { setNoteAction } from '@/app/actions/kindness';
import { startConversationAction } from '@/app/actions/messages';
import { Avatar } from '@/components/ui/primitives';
import { CloseIcon } from '@/components/ui/icons';

export interface NoteItem {
  author: ProfileMini;
  text: string;
  mine: boolean;
}

/**
 * Notes, Instagram-style: a thought of up to 60 characters floating over your
 * photo at the top of the inbox for a day. Yours comes first (tap to write
 * or change it); tap a friend's to answer it in your thread with them.
 */
export function NotesRail({ me, initial }: { me: ProfileMini; initial: NoteItem[] }) {
  const router = useRouter();
  const [notes, setNotes] = useState(initial);
  const [editing, setEditing] = useState(false);
  const [, start] = useTransition();
  const mine = notes.find((n) => n.mine) ?? null;
  const others = notes.filter((n) => !n.mine);

  function open(n: NoteItem) {
    start(async () => {
      const res = await startConversationAction(n.author.id);
      if (res.ok) router.push(`/messages/${res.data.conversationId}`);
    });
  }

  return (
    <>
      <ul className="k-no-scrollbar -mx-2 flex gap-2.5 overflow-x-auto px-3 pb-2 pt-[52px]" aria-label="Notes">
        <li className="shrink-0">
          <NoteBubble
            who={me}
            text={mine?.text ?? null}
            label="Your note"
            placeholder="Leave a note"
            onClick={() => setEditing(true)}
          />
        </li>
        {others.map((n) => (
          <li key={n.author.id} className="shrink-0">
            <NoteBubble
              who={n.author}
              text={n.text}
              label={n.author.displayName.split(/\s+/)[0]}
              onClick={() => open(n)}
            />
          </li>
        ))}
      </ul>

      {editing && (
        <NoteSheet
          current={mine?.text ?? ''}
          onClose={() => setEditing(false)}
          onSave={async (text) => {
            const res = await setNoteAction(text);
            if (!res.ok) return res.error;
            setNotes((all) => [
              ...(text ? [{ author: me, text, mine: true }] : []),
              ...all.filter((n) => !n.mine),
            ]);
            setEditing(false);
            return null;
          }}
        />
      )}
    </>
  );
}

function NoteBubble({
  who, text, label, placeholder, onClick,
}: {
  who: ProfileMini;
  text: string | null;
  label: string;
  placeholder?: string;
  onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} className="group relative flex w-[88px] flex-col items-center">
      {/* Never wider than the slot plus the gap: neighbours' bubbles can't overlap. */}
      <span
        className={`absolute bottom-[calc(100%-18px)] left-1/2 z-10 w-max max-w-[98px] -translate-x-1/2 rounded-[16px] bg-raised px-2.5 py-1.5 text-center text-[11.5px] leading-tight shadow-float transition group-active:scale-95 ${
          text ? 'font-medium text-ink' : 'text-muted'
        }`}
      >
        <span className="line-clamp-2 break-words">{text ?? placeholder}</span>
        <span aria-hidden className="absolute -bottom-[5px] left-5 h-2.5 w-2.5 rounded-full bg-raised" />
        <span aria-hidden className="absolute -bottom-[10px] left-3.5 h-1.5 w-1.5 rounded-full bg-raised" />
      </span>
      <Avatar src={who.avatarUrl} name={who.displayName} size={64} />
      <span className="mt-1.5 w-full truncate text-center text-[11.5px] text-muted">{label}</span>
    </button>
  );
}

function NoteSheet({
  current, onClose, onSave,
}: {
  current: string;
  onClose: () => void;
  onSave: (text: string | null) => Promise<string | null>;
}) {
  const [text, setText] = useState(current);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);

  const save = (value: string | null) =>
    start(async () => {
      setError(await onSave(value));
    });

  return (
    <div
      className="k-enter fixed inset-0 z-[60] flex items-end justify-center bg-black/50 sm:items-center sm:p-6"
      onClick={onClose}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-label="Your note"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          save(text.trim() || null);
        }}
        className="k-sheet w-full max-w-md rounded-t-[28px] bg-raised px-5 pt-4 text-ink shadow-float sm:rounded-[28px] sm:pt-5"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 20px)' }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold tracking-[-0.02em]">Your note</h2>
            <p className="mt-0.5 text-[13px] text-muted">A passing thought. Friends see it in their inbox for 24 hours.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full hover:bg-ink/[0.06]"
          >
            <CloseIcon size={18} />
          </button>
        </div>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={NOTE_MAX}
          autoFocus
          placeholder="Reading in the sun"
          aria-label="Note"
          className="mt-4 w-full rounded-full border border-line bg-surface px-4 py-3 text-[16px] text-ink placeholder:text-muted focus:border-accent focus:outline-none"
        />
        <p className="mt-1 text-right text-[12px] tabular-nums text-muted">
          {text.length}/{NOTE_MAX}
        </p>
        {error && <p role="alert" className="mt-1 text-[13px] text-red-500">{error}</p>}
        <div className="mt-3 flex gap-2">
          {current && (
            <button
              type="button"
              disabled={pending}
              onClick={() => save(null)}
              className="h-12 flex-1 rounded-full bg-ink/[0.07] text-[15px] font-semibold text-ink transition active:scale-[0.98] disabled:opacity-40"
            >
              Remove
            </button>
          )}
          <button
            type="submit"
            disabled={pending || !text.trim()}
            className="h-12 flex-[2] rounded-full bg-ink text-[15px] font-bold text-bg transition active:scale-[0.98] disabled:opacity-40"
          >
            {pending ? 'Sharing…' : 'Share'}
          </button>
        </div>
      </form>
    </div>
  );
}
