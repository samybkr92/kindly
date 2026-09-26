'use client';

import { useState } from 'react';
import type { StoryHighlight } from '@/lib/profile/highlights';
import { StoryViewer } from './StoryViewer';

export function StoryHighlights({
  highlights,
  author,
}: {
  highlights: StoryHighlight[];
  author: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
  };
}) {
  const [activeHighlightIndex, setActiveHighlightIndex] = useState<number | null>(null);
  const [storyIndex, setStoryIndex] = useState(0);

  if (!highlights || highlights.length === 0) return null;

  const activeHighlight = activeHighlightIndex !== null ? highlights[activeHighlightIndex] : null;

  return (
    <div className="mt-4 flex items-center gap-4 overflow-x-auto pb-2 scrollbar-none">
      {highlights.map((h, i) => (
        <button
          key={h.id}
          type="button"
          onClick={() => {
            setActiveHighlightIndex(i);
            setStoryIndex(0);
          }}
          className="group flex flex-col items-center gap-1.5 shrink-0 transition-transform active:scale-95"
        >
          <div className="relative flex h-[64px] w-[64px] items-center justify-center rounded-full p-[2px] ring-2 ring-line transition-all group-hover:ring-accent">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={h.coverUrl}
              alt={h.title}
              className="h-full w-full rounded-full object-cover"
            />
          </div>
          <span className="max-w-[72px] truncate text-[11.5px] font-semibold text-ink/80 group-hover:text-ink">
            {h.title}
          </span>
        </button>
      ))}

      {activeHighlight && (
        <StoryViewer
          ring={{
            author: {
              id: author.id,
              username: author.username,
              displayName: author.displayName,
              avatarUrl: author.avatarUrl,
            },
            stories: activeHighlight.stories.map((s) => ({
              id: s.id,
              author: {
                id: author.id,
                username: author.username,
                displayName: author.displayName,
                avatarUrl: author.avatarUrl,
              },
              mediaUrl: s.mediaUrl,
              mediaType: s.mediaType,
              song: null,
              songStartSec: 0,
              overlays: [],
              createdAt: s.createdAt,
              expiresAt: new Date(Date.now() + 86400000).toISOString(),
            })),
            latestAt: new Date().toISOString(),
          }}
          index={storyIndex}
          setIndex={setStoryIndex}
          canReply={false}
          onClose={() => setActiveHighlightIndex(null)}
        />
      )}
    </div>
  );
}
