'use client';

import { useState, useTransition } from 'react';
import type { ProfileMini } from '@/lib/db/dto';
import { forgetSavedAccountAction, switchAccountAction } from '@/app/actions/accounts';
import { Avatar } from '@/components/ui/primitives';
import { CloseIcon } from '@/components/ui/icons';

/** Accounts still signed in on this device: continue as one, or remove it. */
export function SavedAccounts({
  accounts,
  labels,
}: {
  accounts: ProfileMini[];
  labels: { title: string; continue: string; remove: string };
}) {
  const [list, setList] = useState(accounts);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (list.length === 0) return null;

  return (
    <section>
      <h2 className="mb-2 text-[13px] font-semibold text-muted">{labels.title}</h2>
      <ul className="k-card divide-y divide-line overflow-hidden !rounded-[22px]">
        {list.map((a) => (
          <li key={a.id} className="flex items-center gap-3 py-2.5 pl-3.5 pr-2">
            <Avatar src={a.avatarUrl} name={a.displayName} size={40} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold text-ink">{a.displayName}</span>
              <span className="block truncate text-[13px] text-muted">@{a.username}</span>
            </span>
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  setError(null);
                  const res = await switchAccountAction(a.id);
                  if (res?.error) {
                    setError(res.error);
                    setList((l) => l.filter((x) => x.id !== a.id));
                  }
                })
              }
              className="shrink-0 rounded-full bg-ink px-4 py-2 text-[13px] font-semibold text-bg transition active:scale-95 disabled:opacity-50"
            >
              {labels.continue}
            </button>
            <button
              type="button"
              aria-label={labels.remove.replace('{name}', '@' + a.username)}
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  await forgetSavedAccountAction(a.id);
                  setList((l) => l.filter((x) => x.id !== a.id));
                })
              }
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-ink/5 hover:text-ink"
            >
              <CloseIcon size={15} />
            </button>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="mt-2 text-[13px] text-red-500">{error}</p>}
    </section>
  );
}
