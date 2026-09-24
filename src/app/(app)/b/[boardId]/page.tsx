import Link from 'next/link';
import { PostTile } from '@/components/PostTiles';
import { notFound } from 'next/navigation';
import { getSessionUserId } from '@/lib/auth/session';
import { getBoard, getBoardPosts } from '@/lib/db/repositories/boards';
import { getProfileDoc } from '@/lib/db/repositories/profiles';
import { toObjectId } from '@/lib/db/dto';
import { Empty } from '@/components/ui/primitives';
import { PAGE_COLUMN, TopBar } from '@/components/TopBar';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: { boardId: string } }) {
  const viewerId = await getSessionUserId();
  const id = toObjectId(params.boardId);
  const found = id ? await getBoard(id, viewerId) : null;
  return { title: found ? found.board.title : 'Not found' };
}

/**
 * A board. Grid-first, like the profile archive — a board is a mood, not a
 * timeline, so the posts are shown as a wall of images with no chrome.
 */
export default async function BoardPage({ params }: { params: { boardId: string } }) {
  const viewerId = await getSessionUserId();
  const id = toObjectId(params.boardId);
  if (!id) notFound();

  // getBoard applies the block filter against the board's owner.
  const found = await getBoard(id, viewerId);
  if (!found) notFound();

  const [posts, owner] = await Promise.all([
    getBoardPosts(id, viewerId),
    getProfileDoc(found.owner, viewerId),
  ]);

  return (
    <div data-theme={owner?.themePreset ?? 'dark'} className="min-h-lvh bg-bg text-ink">
      <TopBar title={found.board.title} back={owner ? `/u/${owner.username}` : '/feed'} />
      <main className={`k-enter ${PAGE_COLUMN} pb-10 pt-1`}>
        {owner && (
          <p className="px-1 text-sm text-muted">
            {found.board.postCount} saved by{' '}
            <Link href={`/u/${owner.username}`} className="text-ink hover:underline">
              @{owner.username}
            </Link>
          </p>
        )}

        <div className="mt-6">
          {posts.length === 0 ? (
            <Empty title="Nothing saved here yet" />
          ) : (
            <div className="grid grid-cols-3 gap-1.5 lg:grid-cols-5 lg:gap-2">
              {posts.map((p) => <PostTile key={p.id} post={p} />)}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
