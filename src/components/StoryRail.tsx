'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { StoryRing } from '@/lib/db/repositories/stories';
import type { ProfileMini } from '@/lib/db/dto';
import { createStoryAction } from '@/app/actions/posts';
import { replyToStoryAction } from '@/app/actions/messages';
import { uploadMedia, UploadError } from '@/lib/media/upload-client';
import { ASPECTS, type EditState } from '@/lib/media/image-edit';
import { ImageEditor } from './media/ImageEditor';
import { Avatar } from './ui/primitives';
import { CloseIcon, SlidersIcon } from './ui/icons';

/** A story being prepared: the picked file, and any edit made to it. */
type Draft = {
  file: File;
  original: File;
  preview: string;
  isVideo: boolean;
  edit?: EditState;
  prepared?: boolean;
};

/**
 * Stories as a horizontal rail, Instagram's shape.
 *
 * "Your story" always leads. Its + opens the picker; the chosen photo or video
 * opens full-screen exactly as it will be seen, and nothing is uploaded until
 * "Share to your story" — backing out leaves no orphaned file behind.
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

/** Full-screen preview of a story before it is shared. */
function StoryComposer({
  draft,
  viewer,
  onEdited,
  onClose,
  onShared,
}: {
  draft: Draft;
  viewer: ProfileMini;
  onEdited: (file: File, edit: EditState, prepared: boolean) => void;
  onClose: () => void;
  onShared: () => void;
}) {
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const sharing = progress !== null;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !sharing && !editing) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, sharing, editing]);

  async function share() {
    setError(null);
    setProgress(0);
    try {
      const uploaded = await uploadMedia(draft.file, 'story', setProgress, { prepared: draft.prepared });
      const fd = new FormData();
      fd.set('mediaUrl', uploaded.url);
      fd.set('mediaType', uploaded.mediaType);
      const res = await createStoryAction(null, fd);
      if (!res.ok) throw new UploadError(res.error);
      onShared();
    } catch (err) {
      setError(err instanceof UploadError ? err.message : 'That did not share. Try again.');
      setProgress(null);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="New story"
      className="fixed inset-0 z-50 flex flex-col bg-black text-white"
      style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="flex items-center justify-between px-3 py-3">
        <button
          type="button"
          onClick={onClose}
          disabled={sharing}
          aria-label="Discard"
          className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/10 disabled:opacity-40"
        >
          <CloseIcon size={22} />
        </button>
        <span className="text-sm font-medium">New story</span>
        {draft.isVideo ? (
          <span className="w-10" />
        ) : (
          <button
            type="button"
            onClick={() => setEditing(true)}
            disabled={sharing}
            className="flex h-10 items-center gap-1.5 rounded-full bg-white/15 px-3.5 text-[13px] font-semibold hover:bg-white/20 disabled:opacity-40"
          >
            <SlidersIcon size={16} />
            Edit
          </button>
        )}
      </div>

      {editing && (
        <ImageEditor
          source={draft.original}
          title="Edit story"
          aspects={ASPECTS.story}
          maxLong={1920}
          initial={draft.edit}
          onCancel={() => setEditing(false)}
          onDone={(r) => {
            setEditing(false);
            onEdited(r.file, { framing: r.framing, adjust: r.adjust, aspect: r.aspect }, !r.raw);
          }}
        />
      )}

      <div className="relative mx-auto flex w-full max-w-md flex-1 items-center justify-center overflow-hidden px-2">
        {draft.isVideo ? (
          <video
            src={draft.preview}
            className="max-h-full max-w-full rounded-2xl object-contain"
            autoPlay
            loop
            muted
            playsInline
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={draft.preview} alt="" className="max-h-full max-w-full rounded-2xl object-contain" />
        )}
      </div>

      <div className="mx-auto flex w-full max-w-md flex-col gap-2 px-4 py-4">
        {error && <p role="alert" className="text-center text-[13px] text-red-300">{error}</p>}
        <button
          type="button"
          onClick={share}
          disabled={sharing}
          className="flex h-12 items-center justify-center gap-2.5 rounded-full bg-white px-5 text-[15px]
                     font-semibold text-black transition-transform active:scale-[0.98] disabled:opacity-80"
        >
          <Avatar src={viewer.avatarUrl} name={viewer.displayName} size={26} />
          {sharing
            ? progress !== null && progress < 100 ? `Sharing… ${progress}%` : 'Sharing…'
            : 'Share to your story'}
        </button>
        <p className="text-center text-[11px] text-white/50">Visible to your followers for 24 hours.</p>
      </div>
    </div>
  );
}

function StoryViewer({
  ring,
  index,
  setIndex,
  canReply,
  onClose,
}: {
  ring: StoryRing;
  index: number;
  setIndex: (fn: (i: number) => number) => void;
  canReply: boolean;
  onClose: () => void;
}) {
  const story = ring.stories[index];
  const last = ring.stories.length - 1;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Typing a reply: arrows move the caret, not the story.
      if ((e.target as HTMLElement | null)?.tagName === 'INPUT') return;
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') {
        if (index >= last) onClose();
        else setIndex((i) => i + 1);
      }
      if (e.key === 'ArrowLeft' && index > 0) setIndex((i) => i - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, last, onClose, setIndex]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Stories from ${ring.author.displayName}`}
      className="fixed inset-0 z-50 flex flex-col bg-black"
      style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="mx-auto flex w-full max-w-md gap-1 px-2 pt-2">
        {ring.stories.map((s, i) => (
          <span
            key={s.id}
            className={`h-[3px] flex-1 rounded-full ${i <= index ? 'bg-white' : 'bg-white/30'}`}
          />
        ))}
      </div>

      <div className="mx-auto flex w-full max-w-md items-center gap-2.5 px-3 py-3 text-white">
        <Avatar src={ring.author.avatarUrl} name={ring.author.displayName} size={32} />
        <span className="text-sm font-semibold">{ring.author.username}</span>
        <span className="text-xs text-white/60">{ago(story?.createdAt)}</span>
        <button
          type="button"
          className="ml-auto flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/10"
          aria-label="Close stories"
          onClick={onClose}
        >
          <CloseIcon size={22} />
        </button>
      </div>

      <div className="relative mx-auto flex w-full max-w-md flex-1 items-center justify-center overflow-hidden">
        {story?.mediaType === 'video' ? (
          <video src={story.mediaUrl} className="max-h-full max-w-full" controls autoPlay playsInline />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={story?.mediaUrl} alt="" className="max-h-full max-w-full object-contain" />
        )}

        {/* Explicit taps only — nothing advances on a timer. */}
        <button
          type="button"
          aria-label="Previous story"
          className="absolute inset-y-0 left-0 w-1/3"
          onClick={() => (index === 0 ? onClose() : setIndex((i) => i - 1))}
        />
        <button
          type="button"
          aria-label="Next story"
          className="absolute inset-y-0 right-0 w-1/3"
          onClick={() => (index >= last ? onClose() : setIndex((i) => i + 1))}
        />
      </div>

      {canReply && story && (
        <StoryReply key={story.id} storyId={story.id} name={ring.author.displayName.split(/\s+/)[0]} />
      )}
    </div>
  );
}

const REACTIONS = ['❤️', '😂', '😮', '😢', '👏', '🔥'];

/** Reply or react to a story; it arrives in your thread with its author. */
function StoryReply({ storyId, name }: { storyId: string; name: string }) {
  const [text, setText] = useState('');
  const [sent, setSent] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function send(value: string) {
    const v = value.trim();
    if (!v || sending) return;
    setSending(true);
    const res = await replyToStoryAction(storyId, v);
    setSending(false);
    if (res.ok) {
      setText('');
      setSent(`Sent to ${name}`);
    } else {
      setSent(res.error);
    }
    setTimeout(() => setSent(null), 1800);
  }

  return (
    <div className="relative mx-auto w-full max-w-md px-3 pb-3 pt-2">
      {sent && (
        <p role="status" className="k-enter absolute -top-9 left-1/2 -translate-x-1/2 rounded-full bg-white/15 px-3.5 py-1.5 text-[13px] font-semibold text-white backdrop-blur">
          {sent}
        </p>
      )}
      {!text && (
        <div className="mb-2 flex justify-center gap-1.5">
          {REACTIONS.map((r) => (
            <button
              key={r}
              type="button"
              aria-label={`React ${r}`}
              onClick={() => void send(r)}
              className="flex h-11 w-11 items-center justify-center rounded-full text-[24px] transition hover:bg-white/10 active:scale-125"
            >
              {r}
            </button>
          ))}
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(text);
        }}
        className="flex items-center gap-2 rounded-full border border-white/35 py-1 pl-4 pr-1"
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={`Reply to ${name}…`}
          aria-label={`Reply to ${name}`}
          maxLength={1000}
          className="min-w-0 flex-1 bg-transparent py-2 text-[16px] text-white placeholder:text-white/60 focus:outline-none"
        />
        {text.trim() && (
          <button
            type="submit"
            disabled={sending}
            className="rounded-full bg-white px-4 py-2 text-[14px] font-bold text-black disabled:opacity-60"
          >
            Send
          </button>
        )}
      </form>
    </div>
  );
}

function ago(iso: string | undefined): string {
  if (!iso) return '';
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'now';
  if (mins < 60) return `${mins}m`;
  return `${Math.floor(mins / 60)}h`;
}
