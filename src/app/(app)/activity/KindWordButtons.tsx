'use client';

import { useState, useTransition } from 'react';
import { setKindWordStatusAction } from '@/app/actions/kindness';

/** Approve or hide a kind word right from Activity. */
export function KindWordButtons({ id, status }: { id: string; status: 'pending' | 'shown' | 'hidden' }) {
  const [state, setState] = useState(status);
  const [, start] = useTransition();

  function set(next: 'shown' | 'hidden') {
    const before = state;
    setState(next);
    start(async () => {
      const res = await setKindWordStatusAction(id, next);
      if (!res.ok) setState(before);
    });
  }

  if (state === 'shown') return <span className="shrink-0 text-[12px] font-semibold text-muted">On your profile</span>;
  if (state === 'hidden') return <span className="shrink-0 text-[12px] font-semibold text-muted">Hidden</span>;
  return (
    <span className="flex shrink-0 flex-col gap-1.5">
      <button
        type="button"
        onClick={() => set('shown')}
        className="rounded-full bg-ink px-3.5 py-1.5 text-[12.5px] font-bold text-bg transition active:scale-95"
      >
        Approve
      </button>
      <button
        type="button"
        onClick={() => set('hidden')}
        className="rounded-full bg-ink/[0.07] px-3.5 py-1.5 text-[12.5px] font-semibold text-ink transition active:scale-95"
      >
        Hide
      </button>
    </span>
  );
}
