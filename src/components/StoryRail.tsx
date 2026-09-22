'use client';

import { useState } from 'react';
import type { StoryRing } from '@/lib/db/repositories/stories';
import { Avatar } from './ui/primitives';

/**
 * Stories as a horizontal rail — Instagram's shape, deliberately skippable.
 *
 * It sits above the feed but collapses to nothing when empty, and opening a
 * ring is always an explicit tap: there is no autoplay and no auto-advance
 * into the next person's ring.
 */
export function StoryRail({ rings, viewerId }: { rings: StoryRing[]; viewerId: string }) {
  const [open, setOpen] = useState<StoryRing | null>(null);
  const [index, setIndex] = useState(0);

  if (rings.length === 0) return null;

  return (
    <>
      <div className="-mx-4 flex gap-3.5 overflow-x-auto px-4 pb-1" role="list" aria-label="Stories">
        {rings.map((ring) => (
          <button
            key={ring.author.id}
            type="button"
            role="listitem"
            className="flex w-16 shrink-0 flex-col items-center gap-1.5"
            onClick={() => { setOpen(ring); setIndex(0); }}
          >
            <span className="rounded-full p-[2px] ring-2 ring-accent">
              <Avatar src={ring.author.avatarUrl} name={ring.author.displayName} size={52} />
            </span>
            <span className="w-full truncate text-center text-[11px] text-muted">
              {ring.author.id === viewerId ? 'You' : ring.author.username}
            </span>
          </button>
        ))}
      </div>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Stories from ${open.author.displayName}`}
          className="fixed inset-0 z-50 flex flex-col bg-black"
          onClick={() => setOpen(null)}
        >
          <div className="flex gap-1 p-2" onClick={(e) => e.stopPropagation()}>
            {open.stories.map((s, i) => (
              <span
                key={s.id}
                className={`h-0.5 flex-1 rounded-full ${i <= index ? 'bg-white' : 'bg-white/30'}`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2 px-3 pb-2 text-white" onClick={(e) => e.stopPropagation()}>
            <Avatar src={open.author.avatarUrl} name={open.author.displayName} size={30} />
            <span className="text-sm">{open.author.displayName}</span>
            <button
              type="button"
              className="ml-auto px-2 text-xl leading-none"
              aria-label="Close stories"
              onClick={() => setOpen(null)}
            >
              ×
            </button>
          </div>

          <div className="relative flex flex-1 items-center justify-center" onClick={(e) => e.stopPropagation()}>
            {open.stories[index]?.mediaType === 'video' ? (
              <video src={open.stories[index].mediaUrl} className="max-h-full max-w-full" controls autoPlay playsInline />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={open.stories[index]?.mediaUrl} alt="" className="max-h-full max-w-full object-contain" />
            )}

            {/* Explicit taps only — nothing advances on a timer. */}
            <button
              type="button"
              aria-label="Previous story"
              className="absolute inset-y-0 left-0 w-1/3"
              onClick={() => (index === 0 ? setOpen(null) : setIndex((i) => i - 1))}
            />
            <button
              type="button"
              aria-label="Next story"
              className="absolute inset-y-0 right-0 w-1/3"
              onClick={() =>
                index >= open.stories.length - 1 ? setOpen(null) : setIndex((i) => i + 1)
              }
            />
          </div>
        </div>
      )}
    </>
  );
}
