'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { StoryRing } from '@/lib/db/repositories/stories';
import type { ProfileMini } from '@/lib/db/dto';
import { Avatar } from './ui/primitives';
import { StoryComposer, type Draft } from './story/StoryComposer';
import { StoryViewer } from './story/StoryViewer';

/**
 * Stories as a horizontal rail, Instagram's shape.
 *
 * "Your story" always leads. Its + opens the picker; the chosen photo or video
 * opens full-screen exactly as it will be seen (song and all), and nothing is
 * uploaded until "Share to your story" — backing out leaves no orphaned file
 * behind.
 *
 * Viewing stays explicit: nothing advances on a timer.
 */
export function StoryRail({ rings, viewer }: { rings: StoryRing[]; viewer: ProfileMini }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState<StoryRing | null>(null);
  const [index, setIndex] = useState(0);
  const [draft, setDraft] = useState<Draft | null>(null);

  const own = rings.find((r) => r.author.id === viewer.id) ?? null;
  const others = rings.filter((r) => r.author.id !== viewer.id);

  function view(ring: StoryRing) {
    setOpen(ring);
    setIndex(0);
  }

  function pick() {
    input.current?.click();
  }

  function closeDraft() {
    if (draft) URL.revokeObjectURL(draft.preview);
    setDraft(null);
  }

  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif,video/mp4,video/webm,video/quicktime"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) {
            setDraft({
              file,
              original: file,
              preview: URL.createObjectURL(file),
              isVideo: file.type.startsWith('video/'),
            });
          }
        }}
      />

      <div
        className="k-no-scrollbar -mx-4 flex gap-4 overflow-x-auto px-4 py-1"
        role="list"
        aria-label="Stories"
      >
        {/* Your story: tap the face to watch (if any), the + to add. */}
        <div role="listitem" className="flex w-[68px] shrink-0 flex-col items-center gap-1.5">
          <span className="relative">
            <button
              type="button"
              onClick={() => (own ? view(own) : pick())}
              aria-label={own ? 'View your story' : 'Add to your story'}
              className="block rounded-full active:scale-95"
            >
              <Ring active={Boolean(own)}>
                <Avatar src={viewer.avatarUrl} name={viewer.displayName} size={58} />
              </Ring>
            </button>
            <button
              type="button"
              onClick={pick}
              aria-label="Add to your story"
              className="absolute -bottom-0.5 -right-0.5 flex h-[22px] w-[22px] items-center justify-center
                         rounded-full border-2 border-bg bg-accent text-bg active:scale-90"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                   strokeWidth="3.2" strokeLinecap="round" aria-hidden>
                <path d="M12 5v14M5 12h14" />
              </svg>
            </button>
          </span>
          <span className="w-full truncate text-center text-[11px] text-muted">Your story</span>
        </div>

        {others.map((ring) => (
          <button
            key={ring.author.id}
            type="button"
            role="listitem"
            className="flex w-[68px] shrink-0 flex-col items-center gap-1.5 active:scale-95"
            onClick={() => view(ring)}
          >
            <Ring active>
              <Avatar src={ring.author.avatarUrl} name={ring.author.displayName} size={58} />
            </Ring>
            <span className="w-full truncate text-center text-[11px] text-ink/80">
              {ring.author.username}
            </span>
          </button>
        ))}
      </div>

      {draft && (
        <StoryComposer
          draft={draft}
          viewer={viewer}
          onEdited={(file, edit, prepared) => {
            URL.revokeObjectURL(draft.preview);
            setDraft({ ...draft, file, edit, prepared, preview: URL.createObjectURL(file) });
          }}
          onClose={closeDraft}
          onShared={() => {
            closeDraft();
            router.refresh();
          }}
        />
      )}

      {open && (
        <StoryViewer
          ring={open}
          index={index}
          setIndex={setIndex}
          canReply={open.author.id !== viewer.id}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}

/** Gradient ring when there is something to watch; a hairline when not. */
function Ring({ active, children }: { active: boolean; children: React.ReactNode }) {
  return (
    // Whole-pixel bands: a fractional one (2.5px) rounds differently on each
    // side at phone pixel densities, so the ring looked lopsided.
    <span className={`block rounded-full ${active ? 'k-ring p-[3px]' : 'bg-line p-px'}`}>
      <span className={`block rounded-full bg-bg ${active ? 'p-[2px]' : 'p-[4px]'}`}>{children}</span>
    </span>
  );
}
