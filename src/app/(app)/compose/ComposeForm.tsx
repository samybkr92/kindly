'use client';

import { useEffect, useState } from 'react';
import { useFormState } from 'react-dom';
import { useRouter } from 'next/navigation';
import { createPostAction, createStoryAction } from '@/app/actions/posts';
import { MediaUploader } from '@/components/MediaUploader';
import { LIMITS } from '@/lib/validation/schemas';
import { Banner, Field, Input, SubmitButton, Textarea } from '@/components/ui/primitives';

type Mode = 'post' | 'story';

export function ComposeForm() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('post');
  const [media, setMedia] = useState<{ url: string; mediaType: 'image' | 'video' } | null>(null);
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

  return (
    <form action={mode === 'post' ? postAction : storyAction} className="flex flex-col gap-5">
      <div className="flex gap-2" role="tablist" aria-label="What are you posting?">
        {(['post', 'story'] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={`rounded-full border px-4 py-1.5 text-sm ${
              mode === m ? 'border-accent bg-accent/10 text-ink' : 'border-line text-muted hover:text-ink'
            }`}
          >
            {m === 'post' ? 'Post' : 'Story · 24h'}
          </button>
        ))}
      </div>

      <MediaUploader
        kind={mode}
        label="Choose a photo or video"
        onUploaded={(r) => setMedia({ url: r.url, mediaType: r.mediaType })}
      />

      {media && (
        <>
          <input type="hidden" name="mediaUrl" value={media.url} />
          <input type="hidden" name="mediaType" value={media.mediaType} />
        </>
      )}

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

      <SubmitButton pendingLabel="Posting…" disabled={!media}>
        {mode === 'post' ? 'Post it' : 'Add to your story'}
      </SubmitButton>

      {!media && <p className="-mt-2 text-xs text-muted">Choose a file to continue.</p>}
    </form>
  );
}
