'use client';

import { useEffect, useState } from 'react';
import type { ProfileMini } from '@/lib/db/dto';
import type { Song } from '@/lib/music/types';
import { createStoryAction } from '@/app/actions/posts';
import { uploadMedia, UploadError } from '@/lib/media/upload-client';
import { ASPECTS, type EditState } from '@/lib/media/image-edit';
import { pauseSong, playSong } from '@/lib/client/music';
import { useT } from '@/lib/i18n/client';
import { ImageEditor } from '@/components/media/ImageEditor';
import { SongPicker } from '@/components/music/SongPicker';
import { SongChip } from '@/components/music/bits';
import { Avatar } from '@/components/ui/primitives';
import { CloseIcon, SlidersIcon } from '@/components/ui/icons';
import { MusicIcon } from '@/components/ui/icons-more';
import { OverlayEditor } from '@/components/media/OverlayEditor';
import type { MediaOverlay } from '@/lib/media/overlays';

/** A story being prepared: the picked file, and any edit made to it. */
export type Draft = {
  file: File;
  original: File;
  preview: string;
  isVideo: boolean;
  edit?: EditState;
  prepared?: boolean;
};

/**
 * Full-screen preview of a story before it is shared, exactly as it will be
 * seen — with its song playing if one is added. Nothing is uploaded until
 * "Share to your story".
 */
export function StoryComposer({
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
  const t = useT();
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [song, setSong] = useState<Song | null>(null);
  const [songStartSec, setSongStartSec] = useState(0);
  const [picking, setPicking] = useState(false);
  const [overlays, setOverlays] = useState<MediaOverlay[]>([]);
  const sharing = progress !== null;

  useEffect(() => {
    if (!song) return;
    playSong(song.id, song.preview, { restart: true, startAtSec: songStartSec });
    return () => pauseSong(song.id);
  }, [song, songStartSec]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !sharing && !editing && !picking) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, sharing, editing, picking]);

  async function share() {
    setError(null);
    setProgress(0);
    try {
      const uploaded = await uploadMedia(draft.file, 'story', setProgress, { prepared: draft.prepared });
      const fd = new FormData();
      fd.set('mediaUrl', uploaded.url);
      fd.set('mediaType', uploaded.mediaType);
      if (song) fd.set('songId', song.id);
      if (song) fd.set('songStartSec', String(songStartSec));
      fd.set('overlays', JSON.stringify(overlays));
      const res = await createStoryAction(null, fd);
      if (!res.ok) throw new UploadError(res.error);
      pauseSong();
      onShared();
    } catch (err) {
      setError(err instanceof UploadError ? err.message : 'That did not share. Try again.');
      setProgress(null);
    }
  }

  const topButton =
    'flex h-10 items-center gap-1.5 rounded-full bg-white/15 px-3.5 text-[13px] font-semibold hover:bg-white/20 disabled:opacity-40';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="New story"
      className="fixed inset-0 z-50 flex flex-col bg-black text-white"
      style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="flex items-center gap-2 px-3 py-3">
        <button
          type="button"
          onClick={() => {
            pauseSong();
            onClose();
          }}
          disabled={sharing}
          aria-label="Discard"
          className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/10 disabled:opacity-40"
        >
          <CloseIcon size={22} />
        </button>
        <span className="flex-1 text-sm font-medium">New story</span>
        <button type="button" onClick={() => setPicking(true)} disabled={sharing} className={topButton}>
          <MusicIcon size={16} />
          {t('music.title')}
        </button>
        {!draft.isVideo && (
          <button type="button" onClick={() => setEditing(true)} disabled={sharing} className={topButton}>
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

      <div className="relative mx-auto flex w-full max-w-md flex-1 items-center justify-center overflow-hidden px-2">
        <OverlayEditor mediaUrl={draft.preview} mediaType={draft.isVideo ? 'video' : 'image'} song={song} songStartSec={songStartSec} overlays={overlays} onChange={setOverlays} editable dark />
      </div>

      <div className="mx-auto flex w-full max-w-md flex-col gap-2 px-4 py-4">
        {song && (
          <label className="block rounded-2xl bg-white/10 px-4 py-3 text-[13px]">
            <span className="flex justify-between"><span>Song clip</span><span>{songStartSec}s–{songStartSec + 15}s</span></span>
            <input aria-label="Choose song clip start" className="mt-2 w-full accent-white" type="range" min="0" max="15" step="1" value={songStartSec} onChange={(e) => setSongStartSec(Number(e.target.value))} />
          </label>
        )}
        {song && (
          <SongChip
            tone="photo"
            song={song}
            onChange={() => setPicking(true)}
            onRemove={() => {
              pauseSong(song.id);
              setSong(null);
              setOverlays((current) => current.filter((o) => o.kind !== 'song'));
            }}
          />
        )}
        {error && (
          <p role="alert" className="text-center text-[13px] text-red-300">
            {error}
          </p>
        )}
        <button
          type="button"
          onClick={share}
          disabled={sharing}
          className="flex h-12 items-center justify-center gap-2.5 rounded-full bg-white px-5 text-[15px]
                     font-semibold text-black transition-transform active:scale-[0.98] disabled:opacity-80"
        >
          <Avatar src={viewer.avatarUrl} name={viewer.displayName} size={26} />
          {sharing
            ? progress !== null && progress < 100
              ? `Sharing… ${progress}%`
              : 'Sharing…'
            : 'Share to your story'}
        </button>
        <p className="text-center text-[11px] text-white/50">Visible to your followers for 24 hours.</p>
      </div>
    </div>
  );
}
