'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { CloseIcon } from './ui/icons';

/**
 * Keyboard shortcuts for people on a keyboard (the feed's sidebar says
 * "Press ? for shortcuts"). Two-key "g" chords go places, single keys act.
 * Nothing fires while you are typing in a field, or with a modifier held, so
 * the browser's own shortcuts are never taken.
 */
export function Shortcuts({ username }: { username: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const chord = useRef<number>(0);

  useEffect(() => {
    const go: Record<string, string> = {
      h: '/feed',
      e: '/explore',
      m: '/messages',
      a: '/activity',
      p: `/u/${username}`,
      s: '/settings',
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]:not([data-shortcuts])')) return;

      if (e.key === 'Escape' && open) {
        setOpen(false);
        return;
      }
      if (e.key === '?') {
        e.preventDefault();
        setOpen((o) => !o);
        return;
      }
      if (Date.now() - chord.current < 1200 && go[e.key]) {
        e.preventDefault();
        chord.current = 0;
        setOpen(false);
        router.push(go[e.key]);
        return;
      }
      if (e.key === 'g') {
        chord.current = Date.now();
        return;
      }
      if (e.key === 'n') {
        e.preventDefault();
        router.push('/compose');
      } else if (e.key === '/') {
        e.preventDefault();
        const search = document.querySelector<HTMLInputElement>('input[type="search"]');
        if (search) search.focus();
        else router.push('/explore');
      }
    };

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, router, username]);

  if (!open) return null;

  const rows: [string, string][] = [
    ['g then h', 'Home'],
    ['g then e', 'Search & explore'],
    ['g then m', 'Messages'],
    ['g then a', 'Activity'],
    ['g then p', 'Your profile'],
    ['g then s', 'Settings'],
    ['n', 'New post'],
    ['/', 'Search'],
    ['?', 'Show or hide this'],
  ];

  return (
    <div
      className="k-enter fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-6"
      onClick={() => setOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard shortcuts"
        data-shortcuts
        onClick={(e) => e.stopPropagation()}
        className="k-sheet w-full max-w-sm rounded-[28px] bg-raised p-6 text-ink shadow-float"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold tracking-[-0.02em]">Keyboard shortcuts</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={() => setOpen(false)}
            className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-ink/[0.06]"
          >
            <CloseIcon size={18} />
          </button>
        </div>
        <div className="mt-4 flex flex-col gap-2.5">
          {rows.map(([keys, what]) => (
            <div key={keys} className="flex items-center justify-between gap-4 text-[14px]">
              <span className="text-muted">{what}</span>
              <span className="flex items-center gap-1">
                {keys.split(' then ').map((k, i, all) => (
                  <span key={k} className="flex items-center gap-1">
                    <kbd className="min-w-[26px] rounded-lg border border-line bg-ink/[0.05] px-2 py-0.5 text-center font-sans text-[13px] font-semibold">
                      {k}
                    </kbd>
                    {i < all.length - 1 && <span className="text-[12px] text-muted">then</span>}
                  </span>
                ))}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
