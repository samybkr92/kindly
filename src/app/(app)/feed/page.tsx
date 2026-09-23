import { redirect } from 'next/navigation';
import { getSessionUserId } from '@/lib/auth/session';
import { followingIds } from '@/lib/db/repositories/social';
import { getFeed } from '@/lib/db/repositories/posts';
import { getStoryRings } from '@/lib/db/repositories/stories';
import { getOwnProfile } from '@/lib/db/repositories/profiles';
import { StoryRail } from '@/components/StoryRail';
import { TopBar } from '@/components/TopBar';
import { FeedClient } from './FeedClient';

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
  const [page, rings, me] = await Promise.all([
    getFeed(userId, authorIds),
    getStoryRings(userId, authorIds),
    getOwnProfile(userId),
  ]);
  if (!me) redirect('/onboarding');

  return (
    <>
      <TopBar />
      <main className="k-enter mx-auto w-full max-w-xl px-4 pb-10 pt-4 sm:pt-8">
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
    </>
  );
}
