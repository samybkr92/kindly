'use client';

import { useEffect, useState } from 'react';
import { useFormState } from 'react-dom';
import { useRouter } from 'next/navigation';
import { createPostAction, createStoryAction } from '@/app/actions/posts';
import { MultiMediaPicker, type PickedMedia } from '@/components/MultiMediaPicker';
import { LIMITS, POST_MEDIA_MAX } from '@/lib/validation/schemas';
import { Banner, Field, Input, SubmitButton, Textarea } from '@/components/ui/primitives';
import type { Song } from '@/lib/music/types';
import { pauseSong } from '@/lib/client/music';
import { useT } from '@/lib/i18n/client';
import { SongPicker } from '@/components/music/SongPicker';
import { SongChip } from '@/components/music/bits';
import { MusicIcon } from '@/components/ui/icons-more';
import { OverlayEditor } from '@/components/media/OverlayEditor';
import type { MediaOverlay } from '@/lib/media/overlays';

type Mode = 'post' | 'story';

export function ComposeForm() {
  const t = useT();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('post');
  const [media, setMedia] = useState<PickedMedia[]>([]);
  const [uploading, setUploading] = useState(false);
  const [caption, setCaption] = useState('');
  const [song, setSong] = useState<Song | null>(null);
  const [picking, setPicking] = useState(false);
  const [songStartSec, setSongStartSec] = useState(0);
  const [overlays, setOverlays] = useState<MediaOverlay[]>([]);

  // Leaving the page stops a song still playing from the preview.
  useEffect(() => () => pauseSong(), []);

  const [postState, postAction] = useFormState(createPostAction, null);
  const [storyState, storyAction] = useFormState(createStoryAction, null);

  const state = mode === 'post' ? postState : storyState;

  useEffect(() => {
    if (postState?.ok) router.push(`/p/${postState.data.id}`);
  }, [postState, router]);

  useEffect(() => {
    if (storyState?.ok) router.push('/feed');
  }, [storyState, router]);

  const ready = media.length > 0 && !uploading;

  return (
    <form
      action={mode === 'post' ? postAction : storyAction}
      className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start lg:gap-x-10"
    >
      <div className="flex flex-col gap-5">
      <div
        className="inline-flex self-start rounded-full bg-ink/[0.06] p-1"
        role="tablist"
        aria-label="What are you posting?"
      >
        {(['post', 'story'] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => {
              setMode(m);
              setMedia([]);
              setOverlays([]);
            }}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
              mode === m ? 'bg-surface text-ink shadow-card' : 'text-muted hover:text-ink'
            }`}
          >
            {m === 'post' ? 'Post' : 'Story · 24h'}
          </button>
        ))}
      </div>

      {/* Keyed by mode so switching starts a fresh picker. */}
      <MultiMediaPicker
        key={mode}
        kind={mode}
        max={mode === 'post' ? POST_MEDIA_MAX : 1}
        onChange={setMedia}
        onBusyChange={setUploading}
      />

      {/* One pair per item, in carousel order; the first is the cover. */}
      {media.map((m) => (
        <span key={m.url} hidden>
          <input type="hidden" name="mediaUrl" value={m.url} />
          <input type="hidden" name="mediaType" value={m.mediaType} />
        </span>
      ))}
      </div>

      {media[0] && (
        <div className="relative">
          <OverlayEditor mediaUrl={media[0].url} mediaType={media[0].mediaType} song={song} songStartSec={songStartSec} overlays={overlays} onChange={setOverlays} />
          <input type="hidden" name="overlays" value={JSON.stringify(overlays)} />
        </div>
      )}

      <div className="flex flex-col gap-5 lg:sticky lg:top-32">

      {mode === 'post' && (
        <>
          <Field label="Caption" hint={`${caption.length}/${LIMITS.postCaption}`}>
            <Textarea
              name="caption"
              rows={3}
              maxLength={LIMITS.postCaption}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Say something about it — or don't."
            />
          </Field>

          <Field label="Hashtags" hint="Add up to 10; separate with spaces or commas.">
            <Input name="tags" placeholder="#filmphotography #portra400" />
          </Field>
        </>
      )}

      {/* A song on the post or story, picked from the catalogue. */}
      {song && <input type="hidden" name="songId" value={song.id} />}
      {mode === 'story' && song && <input type="hidden" name="songStartSec" value={songStartSec} />}
      {mode === 'story' && song && <label className="block rounded-2xl border border-line bg-surface px-3 py-2 text-[12px] text-muted">Song clip: {songStartSec}s–{songStartSec + 15}s<input aria-label="Choose song clip start" className="mt-1 w-full accent-current" type="range" min="0" max="15" value={songStartSec} onChange={(e) => setSongStartSec(Number(e.target.value))} /></label>}
      {song ? (
        <SongChip
          song={song}
          onChange={() => setPicking(true)}
          onRemove={() => {
            pauseSong(song.id);
            setSong(null);
            setOverlays((current) => current.filter((o) => o.kind !== 'song'));
          }}
        />
      ) : (
        <button
          type="button"
          onClick={() => setPicking(true)}
          className="flex items-center gap-3 rounded-2xl border border-dashed border-line px-3.5 py-3 text-left
                     transition-colors hover:bg-ink/[0.04]"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink/[0.07] text-ink">
            <MusicIcon size={19} />
          </span>
          <span className="text-[15px] font-semibold text-ink">{t('music.add')}</span>
        </button>
      )}
      {picking && (
        <SongPicker
          onPick={(s) => {
            setSong(s);
            setOverlays((current) => current.some((o) => o.kind === 'song') ? current : [...current, { id: `song-${s.id}`, kind: 'song', value: s.title, x: 50, y: 78 }]);
            setPicking(false);
          }}
          onClose={() => setPicking(false)}
        />
      )}

      {state && !state.ok && <Banner kind="error">{state.error}</Banner>}

      <SubmitButton pendingLabel={mode === 'post' ? 'Posting…' : 'Sharing…'} disabled={!ready}>
        {uploading
          ? 'Uploading…'
          : mode === 'post'
            ? media.length > 1 ? `Post ${media.length} items` : 'Post it'
            : 'Add to your story'}
      </SubmitButton>
      </div>
    </form>
  );
}
