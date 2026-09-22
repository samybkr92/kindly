'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import { FollowButton } from '@/components/FollowButton';
import { ReportDialog } from '@/components/ReportDialog';
import { Button } from '@/components/ui/primitives';
import { blockUserAction } from '@/app/actions/social';
import { startConversationAction } from '@/app/actions/messages';

export function ProfileActions({
  profileId, username, displayName, isSelf, signedIn, initialFollowing,
}: {
  profileId: string;
  username: string;
  displayName: string;
  isSelf: boolean;
  signedIn: boolean;
  initialFollowing: boolean;
}) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [, startTransition] = useTransition();

  if (isSelf) {
    return (
      <Link href="/settings">
        <Button variant="ghost" size="sm">Edit profile</Button>
      </Link>
    );
  }

  if (!signedIn) {
    return (
      <Link href={`/login?next=/u/${username}`}>
        <Button size="sm">Sign in to follow</Button>
      </Link>
    );
  }

  return (
    <div className="relative flex items-center gap-2">
      <FollowButton targetId={profileId} initialFollowing={initialFollowing} />

      <Button
        variant="ghost"
        size="sm"
        onClick={() =>
          startTransition(async () => {
            const res = await startConversationAction(profileId);
            if (res.ok) router.push(`/messages/${res.data.conversationId}`);
          })
        }
      >
        Message
      </Button>

      <button
        type="button"
        aria-label="More options"
        aria-expanded={menuOpen}
        className="rounded-full border border-line px-2.5 py-2 text-sm text-muted hover:text-ink"
        onClick={() => setMenuOpen((v) => !v)}
      >
        ⋯
      </button>

      {menuOpen && (
        <div className="k-card absolute right-0 top-full z-20 mt-1 w-44 overflow-hidden bg-surface">
          <button
            type="button"
            className="block w-full px-3.5 py-2.5 text-left text-sm text-ink hover:bg-ink/5"
            onClick={() => { setMenuOpen(false); setReporting(true); }}
          >
            Report
          </button>
          <button
            type="button"
            className="block w-full px-3.5 py-2.5 text-left text-sm text-red-600 hover:bg-red-500/5"
            onClick={() => {
              setMenuOpen(false);
              if (!confirm(
                `Block ${displayName}?\n\nYou won't see each other's posts, profiles or messages, ` +
                `and you'll both stop following each other.`
              )) return;
              startTransition(async () => {
                const res = await blockUserAction(profileId);
                if (res.ok) router.push('/feed');
              });
            }}
          >
            Block
          </button>
        </div>
      )}

      {reporting && (
        <ReportDialog userId={profileId} subject={`@${username}`} onClose={() => setReporting(false)} />
      )}
    </div>
  );
}
