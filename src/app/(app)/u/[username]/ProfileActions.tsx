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
import { useT } from '@/lib/i18n/client';

/**
 * Follow / Message / more, for someone else's profile. (Your own profile puts
 * Edit profile and Settings in its top bar instead.)
 */
export function ProfileActions({
  profileId, username, displayName, signedIn, initialFollowing, initialRequested = false,
}: {
  profileId: string;
  username: string;
  displayName: string;
  signedIn: boolean;
  initialFollowing: boolean;
  initialRequested?: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [, startTransition] = useTransition();

  if (!signedIn) {
    return (
      <Link href={`/login?next=/u/${username}`} className="block">
        <Button className="w-full">{t('follow.signIn')}</Button>
      </Link>
    );
  }

  return (
    <div className="relative flex items-center gap-2">
      <FollowButton
        targetId={profileId}
        initialFollowing={initialFollowing}
        initialRequested={initialRequested}
        className="flex-1"
      />

      <Button
        variant="ghost"
        className="flex-1"
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const res = await startConversationAction(profileId);
            if (res.ok) router.push(`/messages/${res.data.conversationId}`);
            else setError(res.error);
          })
        }
      >
        {t('follow.message')}
      </Button>

      <button
        type="button"
        aria-label={t('follow.more')}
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
            {t('follow.report')}
          </button>
          <button
            type="button"
            className="block w-full px-3.5 py-2.5 text-left text-sm text-red-600 hover:bg-red-500/5"
            onClick={() => {
              setMenuOpen(false);
              if (!confirm(t('follow.blockConfirm', { name: displayName }))) return;
              startTransition(async () => {
                const res = await blockUserAction(profileId);
                if (res.ok) router.push('/feed');
              });
            }}
          >
            {t('follow.block')}
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="absolute left-0 right-0 top-full mt-2 text-center text-[12.5px] text-red-500">
          {error}
        </p>
      )}

      {reporting && (
        <ReportDialog userId={profileId} subject={`@${username}`} onClose={() => setReporting(false)} />
      )}
    </div>
  );
}
