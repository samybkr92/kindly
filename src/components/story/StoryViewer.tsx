'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { StoryRing } from '@/lib/db/repositories/stories';
import { replyToStoryAction } from '@/app/actions/messages';
import { deleteStoryAction } from '@/app/actions/posts';
import { StorySong } from '@/components/music/PostSong';
import { OverlayLayer } from '@/components/media/OverlayEditor';
import { Avatar } from '@/components/ui/primitives';
import { CloseIcon } from '@/components/ui/icons';
import { TrashIcon } from '@/components/ui/icons-more';

/**
 * Watching someone's stories: one at a time, tap left or right to move.
 * Owner gets a delete button, progress bars, and viewer count.
 * Tap the center to pause/resume; tap the sides to navigate.
 */
export function StoryViewer({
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
  const [storiesList, setStoriesList] = useState(ring.stories);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const progressRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<number>(0);
  const pausedAtRef = useRef<number>(0);

  const story = storiesList[index];
  const last = storiesList.length - 1;
  const isOwner = !canReply;
  const STORY_DURATION = 5000; // 5 seconds per story for images

  // Progress bar auto-advance for images
  const startProgress = useCallback(() => {
    if (story?.mediaType === 'video') return; // video handles its own timing
    startTimeRef.current = Date.now() - pausedAtRef.current;
    pausedAtRef.current = 0;
    if (progressRef.current) clearInterval(progressRef.current);
    progressRef.current = setInterval(() => {
      const elapsed = Date.now() - startTimeRef.current;
      const pct = Math.min((elapsed / STORY_DURATION) * 100, 100);
      setProgress(pct);
      if (elapsed >= STORY_DURATION) {
        if (progressRef.current) clearInterval(progressRef.current);
        if (index >= last) {
          onClose();
        } else {
          setIndex((i) => i + 1);
        }
      }
    }, 50);
  }, [story?.mediaType, index, last, onClose, setIndex]);

  const stopProgress = useCallback(() => {
    if (progressRef.current) {
      clearInterval(progressRef.current);
      progressRef.current = null;
    }
    pausedAtRef.current = Date.now() - startTimeRef.current;
  }, []);

  // Reset and start progress on story change
  useEffect(() => {
    setProgress(0);
    pausedAtRef.current = 0;
    setPaused(false);
    if (!showConfirm) startProgress();
    return () => { if (progressRef.current) clearInterval(progressRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, storiesList, showConfirm]);

  // Pause/resume
  useEffect(() => {
    if (paused) stopProgress();
    else startProgress();
  }, [paused, startProgress, stopProgress]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.tagName === 'INPUT') return;
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') {
        if (index >= last) onClose();
        else setIndex((i) => i + 1);
      }
      if (e.key === 'ArrowLeft' && index > 0) setIndex((i) => i - 1);
      if (e.key === ' ') { e.preventDefault(); setPaused((p) => !p); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, last, onClose, setIndex]);

  async function handleDelete() {
    if (!story || isDeleting) return;
    setIsDeleting(true);
    const res = await deleteStoryAction(story.id);
    setIsDeleting(false);
    setShowConfirm(false);
    if (res.ok) {
      const nextList = storiesList.filter((s) => s.id !== story.id);
      if (nextList.length === 0) {
        onClose();
      } else {
        setStoriesList(nextList);
        if (index >= nextList.length) {
          setIndex(() => nextList.length - 1);
        }
      }
    }
  }

  function goNext() {
    if (index >= last) onClose();
    else setIndex((i) => i + 1);
  }

  function goPrev() {
    if (index === 0) onClose();
    else setIndex((i) => i - 1);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Stories from ${ring.author.displayName}`}
      className="fixed inset-0 z-50 flex flex-col bg-black select-none"
      style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      {/* Progress bars */}
      <div className="mx-auto flex w-full max-w-md gap-1 px-2 pt-2 z-20 relative">
        {storiesList.map((s, i) => (
          <span key={s.id} className="relative h-[3px] flex-1 rounded-full overflow-hidden bg-white/30">
            {i < index && (
              <span className="absolute inset-0 bg-white rounded-full" />
            )}
            {i === index && (
              <span
                className="absolute inset-y-0 left-0 bg-white rounded-full transition-none"
                style={{ width: `${story?.mediaType === 'video' ? 100 : progress}%` }}
              />
            )}
          </span>
        ))}
      </div>

      {/* Header: avatar, name, time, owner controls */}
      <div className="mx-auto flex w-full max-w-md items-center gap-2.5 px-3 py-3 text-white z-20 relative">
        <Avatar src={ring.author.avatarUrl} name={ring.author.displayName} size={32} />
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{ring.author.username}</span>
          {story?.song && (
            <span className="block truncate text-[11.5px] text-white/70">
              ♪ {story.song.title} · {story.song.artist}
            </span>
          )}
        </span>
        <span className="shrink-0 self-start pt-0.5 text-xs text-white/60">{ago(story?.createdAt)}</span>

        {/* Pause indicator for owner */}
        {isOwner && paused && (
          <span className="mx-1 rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-semibold text-white/80">
            Paused
          </span>
        )}

        {story && <OverlayLayer overlays={story.overlays} />}

        {isOwner && story && (
          <button
            type="button"
            className="ml-auto flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/80 hover:bg-white/10 hover:text-red-400 active:scale-90 transition"
            aria-label="Delete story"
            title="Delete story"
            onClick={(e) => { e.stopPropagation(); setShowConfirm(true); }}
          >
            <TrashIcon size={19} />
          </button>
        )}

        <button
          type="button"
          className={`${isOwner ? '' : 'ml-auto'} flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-white/10 active:scale-90 transition`}
          aria-label="Close stories"
          onClick={(e) => { e.stopPropagation(); onClose(); }}
        >
          <CloseIcon size={22} />
        </button>
      </div>

      {/* Main media area */}
      <div className="relative mx-auto flex w-full max-w-md flex-1 items-center justify-center overflow-hidden">
        {story?.mediaType === 'video' ? (
          <video
            key={story.id}
            src={story.mediaUrl}
            className="max-h-full max-w-full"
            controls={!story.song}
            autoPlay
            loop={Boolean(story.song)}
            muted={Boolean(story.song)}
            playsInline
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={story?.id}
            src={story?.mediaUrl}
            alt=""
            className="max-h-full max-w-full object-contain"
            draggable={false}
          />
        )}

        {/* Tap zones — only cover bottom 75% so they don't overlap header */}
        <button
          type="button"
          aria-label="Previous story"
          className="absolute bottom-0 left-0 w-1/3 h-[75%] z-10"
          onClick={goPrev}
          onPointerDown={() => setPaused(true)}
          onPointerUp={() => setPaused(false)}
          onPointerLeave={() => setPaused(false)}
        />
        {/* Pause zone in center */}
        <button
          type="button"
          aria-label={paused ? 'Resume story' : 'Pause story'}
          className="absolute bottom-0 left-1/3 w-1/3 h-[75%] z-10"
          onPointerDown={() => setPaused(true)}
          onPointerUp={() => setPaused(false)}
          onPointerLeave={() => setPaused(false)}
          onClick={() => setPaused((p) => !p)}
        />
        <button
          type="button"
          aria-label="Next story"
          className="absolute bottom-0 right-0 w-1/3 h-[75%] z-10"
          onClick={goNext}
          onPointerDown={() => setPaused(true)}
          onPointerUp={() => setPaused(false)}
          onPointerLeave={() => setPaused(false)}
        />

        {story?.song && <StorySong key={story.id} song={story.song} startAtSec={story.songStartSec} x={story.overlays.find((o) => o.kind === 'song')?.x} y={story.overlays.find((o) => o.kind === 'song')?.y} hidden={story.overlays.find((o) => o.kind === 'song')?.hidden} />}
      </div>

      {/* Owner: viewer count badge */}
      {isOwner && story && (
        <div className="mx-auto flex w-full max-w-md items-center justify-center px-4 py-2 z-20">
          <span className="flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-[13px] font-medium text-white/80 backdrop-blur">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" className="opacity-70">
              <path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5C21.27 7.61 17 4.5 12 4.5zm0 12.5c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/>
            </svg>
            Seen by {(story as unknown as { viewCount?: number }).viewCount ?? 0}
          </span>
        </div>
      )}

      {canReply && story && (
        <StoryReply key={story.id} storyId={story.id} name={ring.author.displayName.split(/\s+/)[0]} />
      )}

      {/* Delete confirmation modal */}
      {showConfirm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xs rounded-3xl bg-neutral-900 p-6 text-center text-white shadow-2xl ring-1 ring-white/10">
            <div className="mb-3 flex items-center justify-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-red-500/15">
                <TrashIcon size={26} />
              </span>
            </div>
            <h3 className="text-lg font-bold">Delete story?</h3>
            <p className="mt-2 text-sm text-neutral-400">
              This photo or video will be permanently removed from your story.
            </p>
            <div className="mt-6 flex flex-col gap-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => void handleDelete()}
                className="w-full rounded-2xl bg-red-600 py-3 text-sm font-bold text-white hover:bg-red-700 active:scale-95 transition disabled:opacity-50"
              >
                {isDeleting ? 'Deleting…' : 'Delete story'}
              </button>
              <button
                type="button"
                onClick={() => setShowConfirm(false)}
                className="w-full rounded-2xl bg-neutral-800 py-3 text-sm font-semibold text-neutral-300 hover:bg-neutral-700 active:scale-95 transition"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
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
    <div className="relative mx-auto w-full max-w-md px-3 pb-3 pt-2 z-20">
      {sent && (
        <p
          role="status"
          className="k-enter absolute -top-9 left-1/2 -translate-x-1/2 rounded-full bg-white/15 px-3.5 py-1.5 text-[13px] font-semibold text-white backdrop-blur"
        >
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
            className="rounded-full bg-white px-4 py-2 text-[14px] font-bold text-black disabled:opacity-60 active:scale-95 transition"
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
