import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSessionUserId } from '@/lib/auth/session';
import { getProfileByUsername } from '@/lib/db/repositories/profiles';
import { listFollowers, listFollowing } from '@/lib/db/repositories/social';
import { followingSet } from '@/lib/db/repositories/discover';
import { toObjectId } from '@/lib/db/dto';
import { canSeeContentOf } from '@/lib/auth/guards';
import { getT } from '@/lib/i18n/server';
import { PAGE_COLUMN, TopBar } from './TopBar';
import { FollowButton } from './FollowButton';
import { Avatar, Empty } from './ui/primitives';

/**
 * A profile's followers or following, as a list you can act on: each row
 * links to the person and carries a Follow button reflecting whether YOU
 * follow them (one query for the whole list).
 */
export async function PeopleListPage({ username, which }: { username: string; which: 'followers' | 'following' }) {
  const viewerId = await getSessionUserId();
  const profile = await getProfileByUsername(username, viewerId);
  if (!profile) notFound();

  const profileId = toObjectId(profile.id)!;
  const t = getT();
  // A private account's lists are part of what only its followers see.
  const visible = await canSeeContentOf(viewerId, profileId);
  const page = !visible
    ? { items: [] }
    : which === 'followers'
      ? await listFollowers(profileId, viewerId, null, 100)
      : await listFollowing(profileId, viewerId, null, 100);
  const youFollow = await followingSet(viewerId, page.items.map((p) => p.id));
  const title = which === 'followers' ? t('title.followers') : t('title.following');

  return (
    <>
      <TopBar title={title} back={`/u/${profile.username}`} />
      <main className={`k-enter ${PAGE_COLUMN} pb-10 pt-1`}>
        <p className="mb-3 px-1 text-sm text-muted">@{profile.username}</p>
        {!visible ? (
          <Empty
            title={t('profile.lockedTitle')}
            body={t('profile.lockedBody', { name: profile.displayName.split(/\s+/)[0] })}
          />
        ) : page.items.length === 0 ? (
          <Empty
            title={which === 'followers' ? t('profile.noFollowers') : t('profile.noFollowing')}
          />
        ) : (
          <ul className="k-card divide-y divide-line !rounded-[24px] px-4 lg:grid lg:grid-cols-2 lg:gap-x-8 lg:divide-y-0 lg:[&>li]:border-b lg:[&>li]:border-line">
            {page.items.map((p) => (
              <li key={p.id} className="flex items-center gap-3 py-3">
                <Link href={`/u/${p.username}`} className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar src={p.avatarUrl} name={p.displayName} size={46} />
                  <span className="min-w-0">
                    <span className="block truncate text-[15px] font-bold text-ink">{p.displayName}</span>
                    <span className="block truncate text-[13px] text-muted">@{p.username}</span>
                  </span>
                </Link>
                {viewerId && !viewerId.equals(toObjectId(p.id)!) && (
                  <FollowButton targetId={p.id} initialFollowing={youFollow.has(p.id)} size="sm" />
                )}
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
