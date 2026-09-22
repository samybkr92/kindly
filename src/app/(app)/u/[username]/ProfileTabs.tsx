'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { PublicAchievement, PublicBoard, PublicPost } from '@/lib/db/dto';
import type { ProfileAbout } from '@/lib/db/types';
import { AboutView } from '@/components/about/AboutView';
import { PostFeed } from '@/components/LoadMore';
import { Card, Empty } from '@/components/ui/primitives';
import { loadMoreUserPostsAction } from './actions';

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

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: 'grid', label: 'Archive', count: posts.length },
    { id: 'about', label: 'About', count: Object.values(about).reduce((n, l) => n + l.length, 0) },
    { id: 'boards', label: 'Boards', count: boards.length },
    { id: 'timeline', label: 'Timeline', count: achievements.length },
  ];

  return (
    <>
      <div role="tablist" className="flex gap-1 border-b border-line">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`-mb-px border-b-2 px-4 py-2.5 text-sm ${
              tab === t.id ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-5">
        {tab === 'grid' && (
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
        )}

        {tab === 'about' && <AboutView about={about} isSelf={isSelf} />}

        {tab === 'boards' && (
          boards.length === 0 ? (
            <Empty title="No boards yet" body="Boards group posts into themes — a mood, a project, a year." />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {boards.map((b) => (
                <Link key={b.id} href={`/b/${b.id}`}>
                  <Card className="overflow-hidden">
                    <div className="aspect-square bg-ink/5">
                      {b.coverUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={b.coverUrl} alt="" className="h-full w-full object-cover" />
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
