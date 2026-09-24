'use client';

import Link from 'next/link';
import { useEffect, useState, useTransition } from 'react';
import type { PublicKindWord } from '@/lib/db/dto';
import { KIND_WORD_MAX } from '@/lib/validation/schemas';
import {
  deleteKindWordAction, kindWordAccessAction, setKindWordStatusAction, writeKindWordAction,
} from '@/app/actions/kindness';
import { Avatar } from '@/components/ui/primitives';
import { CloseIcon } from '@/components/ui/icons';

/**
 * Kind words on a profile: what friends say about someone, in their words.
 *
 * Visitors read the approved ones. Friends (people who follow each other)
 * can write one — or rewrite theirs — which waits for the person to approve.
 * The owner sees what is waiting, and decides.
 */
export function KindWords({
  profileId,
  name,
  initial,
  isSelf,
  signedIn,
}: {
  profileId: string;
  /** First name, for "What do you love about Sam?" */
  name: string;
  initial: PublicKindWord[];
  isSelf: boolean;
  signedIn: boolean;
}) {
  const [words, setWords] = useState(initial);
  const [access, setAccess] = useState<{ allowed: boolean; existing: string | null } | null>(null);
  const [writing, setWriting] = useState(false);
  const [sent, setSent] = useState(false);
  const [showHidden, setShowHidden] = useState(false);
  const [, start] = useTransition();

  // Whether the visitor may write one is asked lazily, after the page shows.
  useEffect(() => {
    if (!signedIn || isSelf) return;
    let alive = true;
    void kindWordAccessAction(profileId).then((r) => {
      if (alive && r.ok) setAccess(r.data);
    });
    return () => {
      alive = false;
    };
  }, [profileId, signedIn, isSelf]);

  const shown = words.filter((w) => w.status === 'shown');
  const pending = isSelf ? words.filter((w) => w.status === 'pending') : [];
  const hidden = isSelf ? words.filter((w) => w.status === 'hidden') : [];
  const visible = [...pending, ...shown, ...(showHidden ? hidden : [])];

  if (!isSelf && shown.length === 0 && !access?.allowed) return null;

  function decide(id: string, status: 'shown' | 'hidden') {
    setWords((ws) => ws.map((w) => (w.id === id ? { ...w, status } : w)));
    start(async () => {
      const res = await setKindWordStatusAction(id, status);
      if (!res.ok) setWords(initial);
    });
  }

  function remove(id: string) {
    setWords((ws) => ws.filter((w) => w.id !== id));
    start(async () => {
      await deleteKindWordAction(id);
    });
  }

  return (
    <section aria-labelledby="kind-words" className="mt-6">
      <div className="mb-2.5 flex items-end justify-between gap-3 px-1">
        <div>
          <h2 id="kind-words" className="text-[17px] font-extrabold tracking-[-0.02em] text-ink">
            Kind words
            {shown.length > 0 && <span className="ml-1.5 text-muted">{shown.length}</span>}
          </h2>
          {isSelf && pending.length > 0 && (
            <p className="text-[12.5px] font-semibold text-accent">{pending.length} waiting for you to approve</p>
          )}
        </div>
        {access?.allowed && (
          <button
            type="button"
            onClick={() => setWriting(true)}
            className="rounded-full bg-ink px-3.5 py-2 text-[13px] font-bold text-bg transition active:scale-95"
          >
            {access.existing ? 'Edit yours' : 'Write one'}
          </button>
        )}
      </div>

      {sent && (
        <p role="status" className="mb-2.5 px-1 text-[13px] text-muted">
          Sent. It shows here once {name} approves it.
        </p>
      )}

      {visible.length === 0 ? (
        <div className="k-card px-5 py-6 text-center">
          <p className="text-[15px] font-semibold text-ink">
            {isSelf ? 'Nothing here yet' : `Be the first to say something kind about ${name}`}
          </p>
          <p className="mx-auto mt-1 max-w-xs text-[13px] text-muted">
            {isSelf
              ? 'When friends — people you follow who follow you back — write about you, you approve it first.'
              : 'Only friends can write here, and nothing shows until they approve it.'}
          </p>
        </div>
      ) : (
        <ul className="k-no-scrollbar -mx-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-3 pb-2 sm:-mx-5 sm:px-5">
          {visible.map((w) => (
            <li
              key={w.id}
              className={`k-card flex w-[82%] max-w-[320px] shrink-0 snap-start flex-col p-5 ${
                w.status === 'hidden' ? 'opacity-60' : ''
              }`}
            >
              <svg width="26" height="20" viewBox="0 0 26 20" aria-hidden className="text-ink/25">
                <path
                  fill="currentColor"
                  d="M0 20V12.2C0 5.3 3.4 1.2 10.1 0l1.2 2.7C7.9 3.8 6.2 6 6 9.3h5V20H0Zm14.7 0V12.2C14.7 5.3 18.1 1.2 24.8 0L26 2.7c-3.4 1.1-5.1 3.3-5.3 6.6h5V20h-11Z"
                />
              </svg>
              <p className="mt-2.5 line-clamp-[8] flex-1 whitespace-pre-wrap text-[15px] leading-relaxed text-ink">
                {w.text}
              </p>
              <Link href={`/u/${w.from.username}`} className="mt-4 flex items-center gap-2.5">
                <Avatar src={w.from.avatarUrl} name={w.from.displayName} size={32} />
                <span className="min-w-0">
                  <span className="block truncate text-[13.5px] font-bold text-ink">{w.from.displayName}</span>
                  <span className="block truncate text-[12px] text-muted">@{w.from.username}</span>
                </span>
              </Link>

              {isSelf && (
                <div className="mt-3.5 flex gap-2 border-t border-line pt-3">
                  {w.status !== 'shown' && (
                    <button
                      type="button"
                      onClick={() => decide(w.id, 'shown')}
                      className="flex-1 rounded-full bg-ink py-2 text-[13px] font-bold text-bg transition active:scale-95"
                    >
                      {w.status === 'pending' ? 'Approve' : 'Show'}
                    </button>
                  )}
                  {w.status !== 'hidden' && (
                    <button
                      type="button"
                      onClick={() => decide(w.id, 'hidden')}
                      className="flex-1 rounded-full bg-ink/[0.07] py-2 text-[13px] font-semibold text-ink transition active:scale-95"
                    >
                      Hide
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => remove(w.id)}
                    className="rounded-full px-3 py-2 text-[13px] font-semibold text-muted hover:text-ink"
                  >
                    Delete
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {hidden.length > 0 && (
        <button
          type="button"
          onClick={() => setShowHidden((v) => !v)}
          className="mt-1 px-1 text-[12.5px] font-semibold text-muted hover:text-ink"
        >
          {showHidden ? 'Collapse hidden' : `${hidden.length} hidden`}
        </button>
      )}

      {writing && access && (
        <KindWordSheet
          name={name}
          existing={access.existing}
          onClose={() => setWriting(false)}
          onSend={async (text) => {
            const res = await writeKindWordAction(profileId, text);
            if (!res.ok) return res.error;
            setAccess({ allowed: true, existing: text });
            setWriting(false);
            setSent(true);
            return null;
          }}
        />
      )}
    </section>
  );
}

function KindWordSheet({
  name, existing, onClose, onSend,
}: {
  name: string;
  existing: string | null;
  onClose: () => void;
  onSend: (text: string) => Promise<string | null>;
}) {
  const [text, setText] = useState(existing ?? '');
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);

  return (
    <div
      className="k-enter fixed inset-0 z-[60] flex items-end justify-center bg-black/50 sm:items-center sm:p-6"
      onClick={onClose}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-label={`A kind word for ${name}`}
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          start(async () => setError(await onSend(text)));
        }}
        className="k-sheet w-full max-w-md rounded-t-[28px] bg-raised px-5 pt-4 text-ink shadow-float sm:rounded-[28px] sm:pt-5"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 20px)' }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold tracking-[-0.02em]">A kind word for {name}</h2>
            <p className="mt-0.5 text-[13px] text-muted">What do you love about them? Keep it kind and true.</p>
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
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={KIND_WORD_MAX}
          rows={5}
          autoFocus
          placeholder={`${name} is the friend who…`}
          aria-label="Your kind word"
          className="mt-4 w-full resize-none rounded-2xl border border-line bg-surface px-4 py-3 text-[16px] leading-relaxed text-ink placeholder:text-muted focus:border-accent focus:outline-none"
        />
        <div className="mt-1 flex items-center justify-between text-[12px] text-muted">
          <span>{name} approves it before anyone sees it.</span>
          <span className="tabular-nums">
            {text.length}/{KIND_WORD_MAX}
          </span>
        </div>
        {error && <p role="alert" className="mt-2 text-[13px] text-red-500">{error}</p>}
        <button
          type="submit"
          disabled={pending || text.trim().length < 3}
          className="mt-4 h-12 w-full rounded-full bg-ink text-[15px] font-bold text-bg transition active:scale-[0.98] disabled:opacity-40"
        >
          {pending ? 'Sending…' : existing ? 'Update' : 'Send'}
        </button>
      </form>
    </div>
  );
}
