'use client';

import { useState, useTransition } from 'react';
import { toggleFollowAction } from '@/app/actions/social';
import { Button } from './ui/primitives';
import { useT } from '@/lib/i18n/client';

export function FollowButton({
  targetId,
  initialFollowing,
  initialRequested = false,
  className,
  size = 'md',
}: {
  targetId: string;
  initialFollowing: boolean;
  /** A request to a private account is waiting. */
  initialRequested?: boolean;
  className?: string;
  size?: 'sm' | 'md';
}) {
  const t = useT();
  const [following, setFollowing] = useState(initialFollowing);
  const [requested, setRequested] = useState(initialRequested);
  const [pending, startTransition] = useTransition();

  return (
    <Button
      variant={following || requested ? 'ghost' : 'primary'}
      className={className}
      size={size}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const was = { following, requested };
          if (following || requested) {
            setFollowing(false);
            setRequested(false);
          } else {
            setFollowing(true);
          }
          const res = await toggleFollowAction(targetId, was.following, was.requested);
          if (res.ok) {
            setFollowing(res.data.state === 'following');
            setRequested(res.data.state === 'requested');
          } else {
            setFollowing(was.following);
            setRequested(was.requested);
          }
        })
      }
    >
      {following ? t('follow.following') : requested ? t('follow.requested') : t('follow.follow')}
    </Button>
  );
}
