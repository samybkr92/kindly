'use client';

import { useState, useTransition } from 'react';
import type { ProfileMini } from '@/lib/db/dto';
import { unblockUserAction } from '@/app/actions/social';
import { useT } from '@/lib/i18n/client';
import { Group } from '@/components/settings/parts';
import { Avatar, Empty } from '@/components/ui/primitives';

export function BlockedList({ initial }: { initial: ProfileMini[] }) {
  const t = useT();
  const [people, setPeople] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (people.length === 0) return <Empty title={t('blocked.empty')} body={t('blocked.emptyBody')} />;

  return (
    <>
      <Group>
        {people.map((p) => (
          <div key={p.id} className="flex min-h-[64px] items-center gap-3.5 px-4 py-3">
            <Avatar src={p.avatarUrl} name={p.displayName} size={40} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-semibold text-ink">{p.displayName}</p>
              <p className="truncate text-[13px] text-muted">@{p.username}</p>
            </div>
            <button
              type="button"
              disabled={pending}
              className="shrink-0 rounded-full border border-line px-4 py-1.5 text-[13px] font-semibold text-ink
                         transition-transform active:scale-95 disabled:opacity-50"
              onClick={() =>
                startTransition(async () => {
                  setError(null);
                  const res = await unblockUserAction(p.id);
                  if (res.ok) setPeople((list) => list.filter((x) => x.id !== p.id));
                  else setError(res.error);
                })
              }
            >
              {t('blocked.unblock')}
            </button>
          </div>
        ))}
      </Group>
      {error && <p role="alert" className="mt-2 px-1 text-[13px] text-red-500">{error}</p>}
    </>
  );
}
