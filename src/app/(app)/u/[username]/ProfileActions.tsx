'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import { FollowButton } from '@/components/FollowButton';
import { ReportDialog } from '@/components/ReportDialog';
import { Button } from '@/components/ui/primitives';
import { MoreIcon } from '@/components/ui/icons';
import { blockUserAction } from '@/app/actions/social';
import { startConversationAction } from '@/app/actions/messages';

/**
 * Follow / Message / more, for someone else's profile. (Your own profile puts
 * Edit profile and Settings in its top bar instead.)
 */
export function ProfileActions({
  profileId, username, displayName, signedIn, initialFollowing,
}: {
  profileId: string;
  username: string;
  displayName: string;
  signedIn: boolean;
  initialFollowing: boolean;
}) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [, startTransition] = useTransition();

  if (!signedIn) {
    return (
      <Link href={`/login?next=/u/${username}`} className="block">
        <Button className="w-full">Sign in to follow</Button>
      </Link>
    );
  }

  return (
    <div className="relative flex items-center gap-2">
      <FollowButton targetId={profileId} initialFollowing={initialFollowing} className="flex-1" />

      <Button
        variant="ghost"
        className="flex-1"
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
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line
                   text-muted transition-transform hover:text-ink active:scale-90"
        onClick={() => setMenuOpen((v) => !v)}
      >
        <MoreIcon size={18} />
      </button>

      {menuOpen && (
        <div className="absolute bottom-full right-0 z-20 mb-2 w-44 overflow-hidden rounded-2xl bg-surface shadow-float">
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
