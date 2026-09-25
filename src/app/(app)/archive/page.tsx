import { redirect } from 'next/navigation';
import { getSessionUserId } from '@/lib/auth/session';
import { getUserArchivedStories } from '@/lib/db/repositories/stories';
import { getUserPosts } from '@/lib/db/repositories/posts';
import { PAGE_COLUMN, TopBar } from '@/components/TopBar';
import { ArchiveView } from './ArchiveView';

export const metadata = { title: 'Archive' };
export const dynamic = 'force-dynamic';

export default async function ArchivePage() {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');

  const [stories, posts] = await Promise.all([
    getUserArchivedStories(userId),
    getUserPosts(userId, userId),
  ]);

  return (
    <>
      <TopBar title="Archive" back="/settings" />
      <main className={`k-enter ${PAGE_COLUMN} pb-12 pt-1`}>
        <ArchiveView
          stories={stories}
          posts={posts.items}
          viewerId={userId.toHexString()}
        />
      </main>
    </>
  );
}
