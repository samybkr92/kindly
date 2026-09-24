'use client';

import { useEffect, useRef, useState } from 'react';
import { COMPRESSION, uploadMedia, UploadError, type UploadKind } from '@/lib/media/upload-client';
import { ASPECTS, type EditState } from '@/lib/media/image-edit';
import { ImageEditor } from './media/ImageEditor';
import { CloseIcon, ImageIcon, PlusIcon, SlidersIcon } from './ui/icons';

export interface PickedMedia {
  url: string;
  mediaType: 'image' | 'video';
}

type Item = {
  key: string;
  file: File;
  /** The file as picked: every edit starts again from this, never from an
      earlier export, so quality never compounds downward. */
  original: File;
  /** Where the editor was left, to reopen it just so. */
  edit?: EditState;
  /** Produced by the editor: uploaded as-is, no second compression. */
  prepared?: boolean;
  /** Local object URL: the preview shows before a byte is uploaded. */
  preview: string;
  isVideo: boolean;
  status: 'queued' | 'uploading' | 'done' | 'error';
  progress: number;
  result?: PickedMedia;
  error?: string;
};

const PARALLEL = 3;

/**
 * Picks and uploads up to `max` photos or videos, Instagram-style: previews
 * appear instantly from the local file, uploads run a few at a time behind
 * them, and the first item is the cover.
 *
 * `onChange` receives only finished uploads, in order; `onBusyChange` says
 * whether anything is still in flight, so the form can hold its submit.
 */
export function MultiMediaPicker({
  kind,
  max,
  onChange,
  onBusyChange,
}: {
  kind: UploadKind;
  max: number;
  onChange: (media: PickedMedia[]) => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const seq = useRef(0);
  const started = useRef(new Set<string>());

  const patch = (key: string, p: Partial<Item>) =>
    setItems((all) => all.map((it) => (it.key === key ? { ...it, ...p } : it)));

  // Upload scheduler: keep up to PARALLEL uploads running from the queue.
  // `started` guards against starting the same file twice if an effect
  // re-runs before the status change lands.
  useEffect(() => {
    const running = items.filter((i) => i.status === 'uploading').length;
    const next = items
      .filter((i) => i.status === 'queued' && !started.current.has(i.key))
      .slice(0, Math.max(0, PARALLEL - running));
    for (const it of next) {
      started.current.add(it.key);
      patch(it.key, { status: 'uploading', progress: 0 });
      uploadMedia(it.file, kind, (progress) => patch(it.key, { progress }), { prepared: it.prepared })
        .then((r) => patch(it.key, { status: 'done', result: { url: r.url, mediaType: r.mediaType } }))
        .catch((err) =>
          patch(it.key, {
            status: 'error',
            error: err instanceof UploadError ? err.message : 'Upload failed.',
          })
        );
    }
  }, [items, kind]);

  // Report upward whenever the finished set or the busy state changes.
  const done = items.flatMap((i) => (i.status === 'done' && i.result ? [i.result] : []));
  const busy = items.some((i) => i.status === 'queued' || i.status === 'uploading');
  const doneKey = JSON.stringify(done);
  useEffect(() => {
    onChange(JSON.parse(doneKey) as PickedMedia[]);
  }, [doneKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);

  // Object URLs hold the file in memory until revoked.
  const previews = useRef(new Set<string>());
  useEffect(() => {
    const set = previews.current;
    return () => set.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  function add(files: File[]) {
    setNote(null);
    const room = max - items.length;
    if (room <= 0 || files.length === 0) return;
    if (files.length > room) {
      setNote(`Up to ${max} per post — the first ${room} were added.`);
    }
    const fresh = files.slice(0, room).map((file): Item => {
      const preview = URL.createObjectURL(file);
      previews.current.add(preview);
      return {
        key: `m${seq.current++}`,
        file,
        original: file,
        preview,
        isVideo: file.type.startsWith('video/'),
        status: 'queued',
        progress: 0,
      };
    });
    setItems((all) => [...all, ...fresh]);
  }

  function remove(key: string) {
    setItems((all) => {
      const gone = all.find((i) => i.key === key);
      if (gone) {
        URL.revokeObjectURL(gone.preview);
        previews.current.delete(gone.preview);
      }
      return all.filter((i) => i.key !== key);
    });
  }

  /**
   * The edited photo replaces the old one under a NEW key: an upload of the
   * old version still in flight then finishes into nothing instead of
   * overwriting the edit.
   */
  function applyEdit(key: string, file: File, edit: EditState, prepared: boolean) {
    setItems((all) =>
      all.map((it) => {
        if (it.key !== key) return it;
        URL.revokeObjectURL(it.preview);
        previews.current.delete(it.preview);
        const preview = URL.createObjectURL(file);
        previews.current.add(preview);
        return {
          ...it,
          key: `m${seq.current++}`,
          file,
          edit,
          prepared,
          preview,
          status: 'queued',
          progress: 0,
          result: undefined,
          error: undefined,
        };
      })
    );
  }

  function moveEarlier(index: number) {
    if (index === 0) return;
    setItems((all) => {
      const next = [...all];
      [next[index - 1], next[index]] = [next[index], next[index - 1]];
      return next;
    });
  }

  const accept =
    'image/jpeg,image/png,image/webp,image/heic,image/heif,video/mp4,video/webm,video/quicktime';

  const dropHandlers = {
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(true);
    },
    onDragLeave: () => setDragging(false),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      add(Array.from(e.dataTransfer.files));
    },
  };

  const btn =
    'absolute top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80';

  return (
    <div className="flex flex-col gap-2">
      <input
        ref={input}
        type="file"
        accept={accept}
        multiple={max > 1}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          add(Array.from(e.target.files ?? []));
          e.target.value = '';
        }}
      />

      {items.length === 0 ? (
        <button
          type="button"
          onClick={() => input.current?.click()}
          {...dropHandlers}
          className={`flex aspect-[4/3] max-h-80 w-full flex-col items-center justify-center gap-3 rounded-2xl
                      border-2 border-dashed text-center transition-colors
                      ${dragging ? 'border-accent bg-accent/5' : 'border-line bg-surface hover:border-muted/60'}`}
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-ink/[0.06] text-ink">
            <ImageIcon size={26} />
          </span>
          <span>
            <span className="block text-[15px] font-semibold text-ink">
              {max > 1 ? 'Add photos or videos' : 'Add a photo or video'}
            </span>
            <span className="mt-1 block text-[13px] text-muted">
              {max > 1 ? `Up to ${max} · tap to choose or drop them here` : 'Tap to choose or drop it here'}
            </span>
          </span>
        </button>
      ) : (
        <ul
          className={`grid gap-2 ${max > 1 ? 'grid-cols-3 sm:grid-cols-4' : 'grid-cols-1'}`}
          {...dropHandlers}
        >
          {items.map((it, i) => (
            <li
              key={it.key}
              className={`relative overflow-hidden rounded-xl bg-raised ${
                max > 1 ? 'aspect-square' : 'mx-auto aspect-[4/5] w-full max-w-sm'
              }`}
            >
              {it.isVideo ? (
                <video src={it.preview} className="h-full w-full object-cover" muted playsInline />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={it.preview} alt="" className="h-full w-full object-cover" />
              )}

              {(it.status === 'queued' || it.status === 'uploading') && (
                <div className="absolute inset-0 flex items-end bg-black/35 p-2">
                  <div className="h-1 w-full overflow-hidden rounded-full bg-white/30">
                    <div
                      className="h-full rounded-full bg-white transition-[width]"
                      style={{ width: `${it.status === 'queued' ? 0 : it.progress}%` }}
                    />
                  </div>
                </div>
              )}

              {it.status === 'error' && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/65 p-2 text-center text-[11px] leading-snug text-white">
                  {it.error}
                </div>
              )}

              {max > 1 && i === 0 && it.status !== 'error' && (
                <span className="absolute bottom-1.5 left-1.5 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold text-white">
                  Cover
                </span>
              )}

              {!it.isVideo && (
                <button
                  type="button"
                  onClick={() => setEditing(it.key)}
                  aria-label={`Edit photo ${i + 1}`}
                  className={`absolute bottom-1.5 right-1.5 flex items-center gap-1 rounded-full bg-black/60 text-white hover:bg-black/80 ${
                    max > 1 ? 'h-7 w-7 justify-center' : 'h-8 px-3 text-[12px] font-semibold'
                  }`}
                >
                  <SlidersIcon size={14} />
                  {max === 1 && 'Edit'}
                </button>
              )}

              <button
                type="button"
                onClick={() => remove(it.key)}
                aria-label={`Remove item ${i + 1}`}
                className={`${btn} right-1.5`}
              >
                <CloseIcon size={14} />
              </button>

              {max > 1 && i > 0 && (
                <button
                  type="button"
                  onClick={() => moveEarlier(i)}
                  aria-label={`Move item ${i + 1} earlier`}
                  className={`${btn} left-1.5`}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                       strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="m14.5 6-6 6 6 6" />
                  </svg>
                </button>
              )}
            </li>
          ))}

          {items.length < max && (
            <li className="aspect-square">
              <button
                type="button"
                onClick={() => input.current?.click()}
                className="flex h-full w-full flex-col items-center justify-center gap-1 rounded-xl border-2
                           border-dashed border-line text-muted transition-colors hover:border-muted/60 hover:text-ink"
              >
                <PlusIcon size={22} />
                <span className="text-[11px] tabular-nums">{items.length}/{max}</span>
              </button>
            </li>
          )}
        </ul>
      )}

      {note && <p className="text-xs text-muted">{note}</p>}
      {items.some((i) => !i.isVideo) && (
        <p className="text-xs text-muted">Tap the sliders on a photo to crop, straighten or adjust it.</p>
      )}

      {(() => {
        const it = items.find((x) => x.key === editing);
        if (!it) return null;
        return (
          <ImageEditor
            source={it.original}
            title="Edit photo"
            aspects={kind === 'story' ? ASPECTS.story : ASPECTS.post}
            maxLong={COMPRESSION[kind].maxWidthOrHeight}
            initial={it.edit}
            onCancel={() => setEditing(null)}
            onDone={(r) => {
              setEditing(null);
              applyEdit(it.key, r.file, { framing: r.framing, adjust: r.adjust, aspect: r.aspect }, !r.raw);
            }}
          />
        );
      })()}
    </div>
  );
}
