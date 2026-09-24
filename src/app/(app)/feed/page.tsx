import { redirect } from 'next/navigation';
import { getSessionUserId } from '@/lib/auth/session';
import { followingIds } from '@/lib/db/repositories/social';
import { getFeed } from '@/lib/db/repositories/posts';
import { getStoryRings } from '@/lib/db/repositories/stories';
import { getOwnProfile } from '@/lib/db/repositories/profiles';
import { StoryRail } from '@/components/StoryRail';
import { PAGE_COLUMN, TopBar } from '@/components/TopBar';
import { ActivityLink } from '@/components/ActivityLink';
import { FeedAside } from '@/components/FeedAside';
import { hasUnseenActivity } from '@/lib/db/repositories/activity';
import { FeedClient } from './FeedClient';
import { getT } from '@/lib/i18n/server';

export const metadata = { title: 'Feed' };
export const dynamic = 'force-dynamic';

/**
 * The home feed: strictly chronological, from people you follow, capped at one
 * page until you ask for more. No ranking, no autoplay, no endless refill.
 */
export default async function FeedPage() {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');

  const authorIds = await followingIds(userId);
  const [page, rings, me, unseen] = await Promise.all([
    getFeed(userId, authorIds),
    getStoryRings(userId, authorIds),
    getOwnProfile(userId),
    hasUnseenActivity(userId),
  ]);
  if (!me) redirect('/onboarding');

  return (
    <>
      <TopBar brand title={getT()('nav.home')} action={<ActivityLink unseen={unseen} />} />
      {/* Feed column, plus a side column of suggestions and trends once the
          screen is wide enough to hold both. */}
      <div className={`relative ${PAGE_COLUMN}`}>
      <main className="k-enter w-full min-w-0 pb-10 pt-1">
        <h1 className="sr-only">Your feed</h1>

        {/* Always shown: "Your story" is where a story gets added. */}
        <div className="mb-5 border-b border-line pb-4">
          <StoryRail
            rings={rings}
            viewer={{ id: me.id, username: me.username, displayName: me.displayName, avatarUrl: me.avatarUrl }}
          />
        </div>

        <FeedClient
          initial={page.items}
          initialCursor={page.nextCursor}
          viewerId={userId.toHexString()}
        />
      </main>
      <div className="absolute left-full top-0 ml-4 hidden h-full xl:block">
        <FeedAside viewerId={userId} />
      </div>
      </div>
    </>
  );
}
