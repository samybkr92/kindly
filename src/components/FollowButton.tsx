'use client';

import { useState, useTransition } from 'react';
import { toggleFollowAction } from '@/app/actions/social';
import { Button } from './ui/primitives';

export function FollowButton({
  targetId,
  initialFollowing,
  className,
}: {
  targetId: string;
  initialFollowing: boolean;
  className?: string;
}) {
  const [following, setFollowing] = useState(initialFollowing);
  const [pending, startTransition] = useTransition();

  return (
    <Button
      variant={following ? 'ghost' : 'primary'}
      className={className}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const was = following;
          setFollowing(!was);
          const res = await toggleFollowAction(targetId, was);
          if (!res.ok) setFollowing(was);
        })
      }
    >
      {following ? 'Following' : 'Follow'}
    </Button>
  );
}
