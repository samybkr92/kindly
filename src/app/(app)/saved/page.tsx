import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ObjectId } from 'mongodb';
import { getSessionUserId } from '@/lib/auth/session';
import { listBoards } from '@/lib/db/repositories/boards';
import { listSaved } from '@/lib/db/repositories/library';
import { getT } from '@/lib/i18n/server';
import { PAGE_COLUMN, TopBar } from '@/components/TopBar';
import { PostTile } from '@/components/PostTiles';
import { Empty } from '@/components/ui/primitives';

export const metadata = { title: 'Saved' };
export const dynamic = 'force-dynamic';

/**
 * Everything you saved, Instagram's "Saved": all posts together, or one of
 * your boards at a time (the chips).
 */
export default async function SavedPage({ searchParams }: { searchParams: { board?: string } }) {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');

  const boards = await listBoards(userId, userId);
  const board = boards.find((b) => b.id === searchParams.board) ?? null;
  const posts = await listSaved(userId, board ? new ObjectId(board.id) : null);
  const t = getT();

  const chip = (on: boolean) =>
    `shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-[13px] font-semibold transition-colors ${
      on ? 'bg-ink text-bg' : 'bg-ink/[0.07] text-ink hover:bg-ink/[0.12]'
    }`;

  return (
    <>
      <TopBar title={t('title.saved')} back="/settings" />
      <main className={`k-enter ${PAGE_COLUMN} pb-12 pt-1`}>
        {boards.length > 0 && (
          <nav aria-label={t('settings.boards')} className="k-no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 sm:-mx-6 sm:px-6">
            <Link href="/saved" className={chip(!board)} aria-current={!board ? 'page' : undefined}>
              {t('saved.all')}
            </Link>
            {boards.map((b) => (
              <Link
                key={b.id}
                href={`/saved?board=${b.id}`}
                className={chip(board?.id === b.id)}
                aria-current={board?.id === b.id ? 'page' : undefined}
              >
                {b.title}
                <span className="ml-1.5 font-medium opacity-60">{b.postCount}</span>
              </Link>
            ))}
          </nav>
        )}

        {posts.length === 0 ? (
          <Empty title={t('saved.emptyTitle')} body={t('saved.emptyBody')} />
        ) : (
          <div className="grid grid-cols-3 gap-1.5 lg:grid-cols-5 lg:gap-2">
            {posts.map((p) => (
              <PostTile key={p.id} post={p} />
            ))}
          </div>
        )}

        {board && (
          <p className="mt-5 text-center">
            <Link href={`/b/${board.id}`} className="text-[13px] font-semibold text-muted underline-offset-2 hover:text-ink hover:underline">
              {t('saved.openBoard')}
            </Link>
          </p>
        )}
      </main>
    </>
  );
}
