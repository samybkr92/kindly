import { redirect } from 'next/navigation';
import { getSessionUserId } from '@/lib/auth/session';
import { listLiked } from '@/lib/db/repositories/library';
import { getT } from '@/lib/i18n/server';
import { PAGE_COLUMN, TopBar } from '@/components/TopBar';
import { PostTile } from '@/components/PostTiles';
import { Empty } from '@/components/ui/primitives';

export const metadata = { title: 'Liked' };
export const dynamic = 'force-dynamic';

/** Every post you liked, most recent like first. */
export default async function LikedPage() {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');
  const posts = await listLiked(userId);
  const t = getT();

  return (
    <>
      <TopBar title={t('title.liked')} back="/settings" />
      <main className={`k-enter ${PAGE_COLUMN} pb-12 pt-1`}>
        {posts.length === 0 ? (
          <Empty title={t('liked.emptyTitle')} body={t('liked.emptyBody')} />
        ) : (
          <div className="grid grid-cols-3 gap-1.5 lg:grid-cols-5 lg:gap-2">
            {posts.map((p) => (
              <PostTile key={p.id} post={p} />
            ))}
          </div>
        )}
      </main>
    </>
  );
}
