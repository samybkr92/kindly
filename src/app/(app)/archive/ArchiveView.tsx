'use client';

import { useState } from 'react';
import type { PublicStory, PublicPost } from '@/lib/db/dto';
import { StoryViewer } from '@/components/story/StoryViewer';
import { PostFeed } from '@/components/LoadMore';
import { Empty } from '@/components/ui/primitives';
import { Segmented } from '@/components/ui/Segmented';
import { PlayIcon } from '@/components/ui/icons';
import { sized } from '@/lib/media/src';

type Tab = 'stories' | 'posts';

export function ArchiveView({
  stories,
  posts,
  viewerId,
}: {
  stories: PublicStory[];
  posts: PublicPost[];
  viewerId: string;
}) {
  const [tab, setTab] = useState<Tab>('stories');
  const [activeStoryIndex, setActiveStoryIndex] = useState<number | null>(null);

  const tabs: { id: Tab; label: string }[] = [
    { id: 'stories', label: 'Story Archive' },
    { id: 'posts', label: 'Posts' },
  ];

  const storyRing = stories.length > 0 && stories[0] ? {
    author: stories[0].author,
    stories: stories,
    latestAt: stories[0].createdAt,
  } : null;

  return (
    <>
      <Segmented label="Archive section" value={tab} onChange={setTab} options={tabs} />

      <div className="mt-5">
        {tab === 'stories' && (
          stories.length === 0 ? (
            <Empty
              title="No archived stories"
              body="Stories you post will be saved in your private archive here."
            />
          ) : (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5">
              {stories.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActiveStoryIndex(idx)}
                  className="group relative aspect-[9/16] overflow-hidden rounded-2xl bg-ink/10 text-left active:scale-95 transition-transform"
                >
                  {s.mediaType === 'video' ? (
                    <video src={`${s.mediaUrl}#t=0.1`} preload="metadata" muted className="h-full w-full object-cover" />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={sized(s.mediaUrl, 300)} alt="" className="h-full w-full object-cover" />
                  )}

                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-80" />
                  
                  {s.mediaType === 'video' && (
                    <span className="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur">
                      <PlayIcon size={12} />
                    </span>
                  )}

                  <div className="absolute bottom-2 left-2 right-2 text-white">
                    <p className="text-[11px] font-semibold opacity-90">
                      {new Date(s.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                    </p>
                    {s.song && (
                      <p className="truncate text-[10px] text-white/70">♪ {s.song.title}</p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )
        )}

        {tab === 'posts' && (
          <PostFeed
            initial={posts}
            initialCursor={null}
            viewerId={viewerId}
            layout="grid"
            loadMore={async () => ({ items: [], nextCursor: null })}
            emptyTitle="No posts archived"
          />
        )}
      </div>

      {activeStoryIndex !== null && storyRing && (
        <StoryViewer
          ring={storyRing}
          index={activeStoryIndex}
          setIndex={(fn) => {
            const next = typeof fn === 'function' ? fn(activeStoryIndex) : fn;
            if (next < 0 || next >= stories.length) {
              setActiveStoryIndex(null);
            } else {
              setActiveStoryIndex(next);
            }
          }}
          canReply={false}
          onClose={() => setActiveStoryIndex(null)}
        />
      )}
    </>
  );
}
