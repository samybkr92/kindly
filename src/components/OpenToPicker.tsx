'use client';

import { useState, useTransition } from 'react';
import { OPEN_TO, OPEN_TO_MAX, type OpenTo } from '@/lib/validation/schemas';
import { OPEN_TO_LABEL } from '@/lib/profile/open-to';
import { setOpenToAction } from '@/app/actions/kindness';
import { CheckIcon } from './ui/icons';

/**
 * "Open to": what you'd love people to ask you about. Saves on the tap, like
 * the mode picker — there is nothing to submit.
 */
export function OpenToPicker({ initial }: { initial: OpenTo[] }) {
  const [picked, setPicked] = useState<OpenTo[]>(initial);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();

  function toggle(v: OpenTo) {
    const on = picked.includes(v);
    if (!on && picked.length >= OPEN_TO_MAX) {
      setError(`Pick up to ${OPEN_TO_MAX} — the ones you mean most.`);
      return;
    }
    const next = on ? picked.filter((x) => x !== v) : [...picked, v];
    const before = picked;
    setPicked(next);
    setError(null);
    start(async () => {
      const res = await setOpenToAction(next);
      if (!res.ok) {
        setPicked(before);
        setError(res.error);
      }
    });
  }

  return (
    <fieldset>
      <legend className="text-[13px] font-medium text-muted">Open to</legend>
      <p className="mt-0.5 text-[12.5px] text-muted">
        What would you love people to reach out about? Shown on your profile, and in Explore.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {OPEN_TO.map((v) => {
          const on = picked.includes(v);
          return (
            <button
              key={v}
              type="button"
              onClick={() => toggle(v)}
              aria-pressed={on}
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-semibold transition active:scale-95 ${
                on ? 'k-active k-active-ink' : 'bg-ink/[0.06] text-ink hover:bg-ink/[0.1]'
              }`}
            >
              {on && <CheckIcon size={14} />}
              {OPEN_TO_LABEL[v]}
            </button>
          );
        })}
      </div>
      {error && <p role="alert" className="mt-2 text-[12.5px] text-red-500">{error}</p>}
    </fieldset>
  );
}
