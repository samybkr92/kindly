import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSessionUserId } from '@/lib/auth/session';
import { getBoard, getBoardPosts } from '@/lib/db/repositories/boards';
import { getProfileDoc } from '@/lib/db/repositories/profiles';
import { toObjectId } from '@/lib/db/dto';
import { Empty } from '@/components/ui/primitives';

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
    <div data-theme={owner?.themePreset ?? 'dark'} className="min-h-dvh bg-bg text-ink">
      <main className="mx-auto w-full max-w-2xl px-4 py-6">
        <h1 className="font-display text-2xl text-ink">{found.board.title}</h1>
        {owner && (
          <p className="mt-1 text-sm text-muted">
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
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {posts.map((p) => (
                <Link
                  key={p.id}
                  href={`/p/${p.id}`}
                  className="block aspect-square overflow-hidden rounded-lg bg-ink/5"
                >
                  {p.mediaType === 'video' ? (
                    <video
                      src={p.mediaUrl}
                      className="h-full w-full object-cover"
                      muted
                      playsInline
                      preload="metadata"
                    />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={p.mediaUrl}
                      alt={p.caption ?? ''}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  )}
                </Link>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
