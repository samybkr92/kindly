'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { PublicAchievement, PublicBoard, PublicPost } from '@/lib/db/dto';
import type { ProfileAbout } from '@/lib/db/types';
import { AboutView } from '@/components/about/AboutView';
import { PostFeed } from '@/components/LoadMore';
import { Card, Empty } from '@/components/ui/primitives';
import { Segmented } from '@/components/ui/Segmented';
import { loadMoreUserPostsAction } from './actions';
import { sized } from '@/lib/media/src';

type Tab = 'grid' | 'about' | 'boards' | 'timeline';

export function ProfileTabs({
  posts, postsCursor, boards, achievements, viewerId, profileId, about, isSelf,
}: {
  posts: PublicPost[];
  postsCursor: string | null;
  boards: PublicBoard[];
  achievements: PublicAchievement[];
  viewerId: string | null;
  profileId: string;
  about: ProfileAbout;
  isSelf: boolean;
}) {
  const [tab, setTab] = useState<Tab>('grid');

  const tabs: { id: Tab; label: string }[] = [
    { id: 'grid', label: 'Archive' },
    { id: 'about', label: 'About' },
    { id: 'boards', label: 'Boards' },
    { id: 'timeline', label: 'Timeline' },
  ];

  return (
    <>
      <Segmented label="Profile sections" value={tab} onChange={setTab} options={tabs} />

      <div className="mt-5">
        {tab === 'grid' && (
          <div>
            {isSelf && (
              <div className="mb-4 flex items-center justify-between rounded-2xl bg-ink/[0.04] p-3.5">
                <div className="flex flex-col">
                  <span className="text-sm font-bold text-ink">Story & Posts Archive</span>
                  <span className="text-xs text-muted">View all your saved past stories & posts</span>
                </div>
                <Link
                  href="/archive"
                  className="rounded-full bg-ink px-4 py-2 text-xs font-bold text-bg transition-transform active:scale-95"
                >
                  View Archive
                </Link>
              </div>
            )}
            <PostFeed
              initial={posts}
              initialCursor={postsCursor}
              viewerId={viewerId}
              layout="grid"
              loadMore={async (cursor) => {
                const res = await loadMoreUserPostsAction(profileId, cursor);
                return res.ok ? res.data : { items: [], nextCursor: null };
              }}
              emptyTitle="No posts yet"
            />
          </div>
        )}

        {tab === 'about' && <AboutView about={about} isSelf={isSelf} />}

        {tab === 'boards' && (
          boards.length === 0 ? (
            <Empty title="No boards yet" body="Boards group posts into themes — a mood, a project, a year." />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {boards.map((b) => (
                <Link key={b.id} href={`/b/${b.id}`}>
                  <Card className="overflow-hidden !rounded-[22px]">
                    <div className="aspect-square bg-ink/5">
                      {b.coverUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={sized(b.coverUrl, 190)} alt="" loading="lazy" className="h-full w-full object-cover" />
                      )}
                    </div>
                    <div className="p-2.5">
                      <p className="truncate font-display text-sm text-ink">{b.title}</p>
                      <p className="text-xs text-muted">{b.postCount} saved</p>
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          )
        )}

        {tab === 'timeline' && (
          achievements.length === 0 ? (
            <Empty
              title="Nothing on the timeline yet"
              body="Milestones that aren't jobs: the year you learned to throw pots, the first loaf that worked."
            />
          ) : (
            <ol className="flex flex-col gap-0">
              {achievements.map((a) => (
                <li key={a.id} className="flex gap-3.5 border-l border-line pb-5 pl-4 last:pb-0">
                  <div className="flex-1">
                    <div className="flex items-baseline gap-2">
                      {a.icon && <span aria-hidden>{a.icon}</span>}
                      <p className="font-display text-sm text-ink">{a.title}</p>
                    </div>
                    {a.date && (
                      <p className="mt-0.5 text-xs text-muted">
                        {new Date(a.date).toLocaleDateString(undefined, { year: 'numeric', month: 'long' })}
                      </p>
                    )}
                    {a.description && (
                      <p className="mt-1.5 whitespace-pre-wrap text-sm text-muted">{a.description}</p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          )
        )}
      </div>
    </>
  );
}
