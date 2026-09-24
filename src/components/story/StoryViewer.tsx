'use client';

import { useEffect, useState } from 'react';
import type { StoryRing } from '@/lib/db/repositories/stories';
import { replyToStoryAction } from '@/app/actions/messages';
import { StorySong } from '@/components/music/PostSong';
import { Avatar } from '@/components/ui/primitives';
import { CloseIcon } from '@/components/ui/icons';

/**
 * Watching someone's stories: one at a time, tap left or right to move, and
 * the story's song (if it has one) plays while it is on screen. Nothing
 * advances on a timer.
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
          <span key={s.id} className={`h-[3px] flex-1 rounded-full ${i <= index ? 'bg-white' : 'bg-white/30'}`} />
        ))}
      </div>

      <div className="mx-auto flex w-full max-w-md items-center gap-2.5 px-3 py-3 text-white">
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
        <button
          type="button"
          className="ml-auto flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-white/10"
          aria-label="Close stories"
          onClick={onClose}
        >
          <CloseIcon size={22} />
        </button>
      </div>

      <div className="relative mx-auto flex w-full max-w-md flex-1 items-center justify-center overflow-hidden">
        {story?.mediaType === 'video' ? (
          // With a song on the story, the song is the sound.
          <video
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

        {story?.song && <StorySong key={story.id} song={story.song} />}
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
