'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import type { PublicRequest } from '@/lib/db/repositories/requests';
import { approveFollowRequestAction, declineFollowRequestAction } from '@/app/actions/social';
import { useT } from '@/lib/i18n/client';
import { FollowButton } from '@/components/FollowButton';
import { Avatar, Button } from '@/components/ui/primitives';

/**
 * People asking to follow a private account. Confirm makes them a follower
 * (the row then offers to follow them back); Delete quietly drops it.
 */
export function RequestList({ initial, youFollow }: { initial: PublicRequest[]; youFollow: string[] }) {
  const t = useT();
  const [rows, setRows] = useState(initial.map((r) => ({ ...r, approved: false })));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const following = new Set(youFollow);

  function act(id: string, approve: boolean) {
    setError(null);
    startTransition(async () => {
      const res = approve ? await approveFollowRequestAction(id) : await declineFollowRequestAction(id);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setRows((list) =>
        approve ? list.map((r) => (r.from.id === id ? { ...r, approved: true } : r)) : list.filter((r) => r.from.id !== id)
      );
    });
  }

  return (
    <>
      <ul className="k-card divide-y divide-line !rounded-[24px] px-4 lg:grid lg:grid-cols-2 lg:gap-x-8 lg:divide-y-0 lg:[&>li]:border-b lg:[&>li]:border-line">
        {rows.map(({ from, approved }) => (
          <li key={from.id} className="flex items-center gap-3 py-3">
            <Link href={`/u/${from.username}`} className="shrink-0">
              <Avatar src={from.avatarUrl} name={from.displayName} size={44} />
            </Link>
            <Link href={`/u/${from.username}`} className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-bold text-ink">{from.displayName}</p>
              <p className="truncate text-[13px] text-muted">
                {approved ? t('requests.approved') : `@${from.username}`}
              </p>
            </Link>
            {approved ? (
              !following.has(from.id) && (
                <FollowButton targetId={from.id} initialFollowing={false} size="sm" />
              )
            ) : (
              <div className="flex shrink-0 gap-2">
                <Button size="sm" disabled={pending} onClick={() => act(from.id, true)}>
                  {t('requests.confirm')}
                </Button>
                <Button size="sm" variant="ghost" disabled={pending} onClick={() => act(from.id, false)}>
                  {t('requests.delete')}
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="mt-2 px-1 text-[13px] text-red-500">{error}</p>}
    </>
  );
}
