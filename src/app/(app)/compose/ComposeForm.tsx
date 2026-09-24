'use client';

import { useEffect, useState } from 'react';
import { useFormState } from 'react-dom';
import { useRouter } from 'next/navigation';
import { createPostAction, createStoryAction } from '@/app/actions/posts';
import { MultiMediaPicker, type PickedMedia } from '@/components/MultiMediaPicker';
import { LIMITS, POST_MEDIA_MAX } from '@/lib/validation/schemas';
import { Banner, Field, Input, SubmitButton, Textarea } from '@/components/ui/primitives';

type Mode = 'post' | 'story';

export function ComposeForm() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('post');
  const [media, setMedia] = useState<PickedMedia[]>([]);
  const [uploading, setUploading] = useState(false);
  const [caption, setCaption] = useState('');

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

          <Field label="Tags" hint="Comma separated, up to 10.">
            <Input name="tags" placeholder="film photography, portra400" />
          </Field>

          <Field label="Song" hint="Paste a Spotify track link. Optional.">
            <Input name="songUrl" type="url" placeholder="https://open.spotify.com/track/…" />
          </Field>
        </>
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
