'use client';

import { useEffect } from 'react';
import { VIBE_LIST, type Vibe } from '@/lib/chat/vibes';
import type { VibeId } from '@/lib/validation/schemas';
import type { ChatItem } from './MessageRow';
import { CheckIcon, CloseIcon, CopyIcon, HeartIcon, UndoIcon } from '@/components/ui/icons';

function useEscape(onClose: () => void) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
}

/** A bottom sheet on phones, a centred card wider. */
function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: React.ReactNode }) {
  useEscape(onClose);
  return (
    <div
      className="k-enter fixed inset-0 z-[60] flex items-end justify-center bg-black/50 sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
        className="k-sheet max-h-[88dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-[28px] bg-raised px-5 pt-3 text-ink shadow-float sm:rounded-[28px] sm:pt-5"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 20px)' }}
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-ink/20 sm:hidden" />
        {children}
      </div>
    </div>
  );
}

export function VibePicker({
  current, onPick, onClose,
}: {
  current: VibeId;
  onPick: (id: VibeId) => void;
  onClose: () => void;
}) {
  return (
    <Sheet label="Chat vibe" onClose={onClose}>
      <h2 className="text-lg font-extrabold tracking-[-0.02em]">Vibe</h2>
      <p className="mt-0.5 text-sm text-muted">You both see it. Changing it leaves a note in the chat.</p>
      <ul className="mt-4 grid grid-cols-4 gap-x-2.5 gap-y-3 sm:grid-cols-5">
        {VIBE_LIST.map((v) => (
          <li key={v.id}>
            <button
              type="button"
              onClick={() => onPick(v.id)}
              aria-pressed={current === v.id}
              className="group w-full"
            >
              <VibeSwatch v={v} selected={current === v.id} />
              <span className="mt-1 block truncate text-center text-[12px] font-semibold">{v.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

function VibeSwatch({ v, selected }: { v: Vibe; selected: boolean }) {
  return (
    <span
      className="relative block aspect-[4/5] overflow-hidden rounded-2xl border border-line transition group-active:scale-95"
      style={{
        background: v.id === 'default' ? 'rgb(var(--k-bg))' : v.bg,
        outline: selected ? '2.5px solid rgb(var(--k-ink))' : 'none',
        outlineOffset: 2,
      }}
    >
      <span
        className="absolute left-1.5 top-2.5 h-3 w-[55%] rounded-full"
        style={{ background: v.theirs, backdropFilter: v.frosted ? 'blur(6px)' : undefined }}
      />
      <span className="absolute left-1.5 top-[26px] h-3 w-[38%] rounded-full" style={{ background: v.theirs }} />
      <span className="absolute bottom-[22px] right-1.5 h-3 w-[60%] rounded-full" style={{ background: v.mine }} />
      <span className="absolute bottom-1.5 right-1.5 h-3 w-[42%] rounded-full" style={{ background: v.mine }} />
      {selected && (
        <span className="absolute left-1/2 top-1/2 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-black shadow">
          <CheckIcon size={14} />
        </span>
      )}
    </span>
  );
}

export function MessageMenu({
  m, onClose, onHeart, onUnsend,
}: {
  m: ChatItem;
  onClose: () => void;
  onHeart: () => void;
  onUnsend: () => void;
}) {
  const row =
    'flex w-full items-center gap-3.5 rounded-2xl px-3 py-3.5 text-left text-[15px] font-semibold transition hover:bg-ink/[0.05] active:bg-ink/[0.08]';
  const canHeart = !m.call && !m.event && !m.pending && !m.failed;
  return (
    <Sheet label="Message options" onClose={onClose}>
      {m.content && !m.call && !m.event && (
        <p className="mb-3 line-clamp-3 rounded-2xl bg-ink/[0.06] px-3.5 py-2.5 text-[14px] text-ink/90">{m.content}</p>
      )}
      <div className="flex flex-col">
        {canHeart && (
          <button type="button" className={row} onClick={onHeart}>
            <HeartIcon size={22} filled={m.heartedByMe} className={m.heartedByMe ? 'text-[#ff3040]' : ''} />
            {m.heartedByMe ? 'Remove heart' : 'Heart'}
          </button>
        )}
        {m.content && (
          <button
            type="button"
            className={row}
            onClick={() => {
              void navigator.clipboard?.writeText(m.content ?? '').catch(() => undefined);
              onClose();
            }}
          >
            <CopyIcon size={22} />
            Copy text
          </button>
        )}
        {m.isMine && !m.call && !m.event && !m.pending && (
          <button type="button" className={`${row} text-[#ff3b30]`} onClick={onUnsend}>
            <UndoIcon size={22} />
            Unsend
          </button>
        )}
        <button type="button" className={`${row} justify-center text-muted`} onClick={onClose}>
          Cancel
        </button>
      </div>
    </Sheet>
  );
}

/** Full-screen photo or video; tap outside or press Esc to close. */
export function MediaViewer({ m, onClose }: { m: ChatItem; onClose: () => void }) {
  useEscape(onClose);
  if (!m.mediaUrl) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={m.mediaType === 'video' ? 'Video' : 'Photo'}
      className="k-enter fixed inset-0 z-[65] flex items-center justify-center bg-black/95"
      onClick={onClose}
    >
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute right-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur"
        style={{ top: 'calc(env(safe-area-inset-top) + 12px)' }}
      >
        <CloseIcon size={20} />
      </button>
      <div onClick={(e) => e.stopPropagation()} className="flex max-h-full max-w-full items-center justify-center p-3">
        {m.mediaType === 'video' ? (
          <video src={m.mediaUrl} controls autoPlay playsInline className="max-h-[88dvh] max-w-full rounded-xl" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={m.mediaUrl} alt="" className="max-h-[88dvh] max-w-full rounded-xl object-contain" />
        )}
      </div>
    </div>
  );
}
