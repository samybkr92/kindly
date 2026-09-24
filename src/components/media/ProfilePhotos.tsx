'use client';

import { useRef, useState } from 'react';
import { uploadMedia } from '@/lib/media/upload-client';
import { ASPECTS, type EditResult } from '@/lib/media/image-edit';
import { Avatar } from '@/components/ui/primitives';
import { ImageIcon } from '@/components/ui/icons';
import { ImageEditor } from './ImageEditor';
import { sized } from '@/lib/media/src';

type Field = 'avatarUrl' | 'bannerUrl';

/**
 * Profile photo and cover, edited where they are seen: the cover as it will
 * frame the profile, the photo in its ring on top. Every new photo goes
 * through the editor (position, zoom, straighten, light, filters) and is
 * saved at full quality; "Adjust" reopens the current one.
 */
export function ProfilePhotos({
  avatarUrl,
  bannerUrl,
  displayName,
  onSave,
}: {
  avatarUrl: string | null;
  bannerUrl: string | null;
  displayName: string;
  onSave: (field: Field, url: string | null) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [urls, setUrls] = useState({ avatarUrl, bannerUrl });
  const [editing, setEditing] = useState<{ field: Field; source: File | string } | null>(null);
  const [progress, setProgress] = useState<{ field: Field; pct: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pickAvatar = useRef<HTMLInputElement>(null);
  const pickBanner = useRef<HTMLInputElement>(null);

  async function save(field: Field, result: EditResult) {
    setEditing(null);
    setError(null);
    setProgress({ field, pct: 0 });
    try {
      const kind = field === 'avatarUrl' ? 'avatar' : 'banner';
      const up = await uploadMedia(result.file, kind, (pct) => setProgress({ field, pct }), {
        prepared: !result.raw,
      });
      const res = await onSave(field, up.url);
      if (!res.ok) throw new Error(res.error ?? 'That did not save.');
      setUrls((u) => ({ ...u, [field]: up.url }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That upload failed.');
    } finally {
      setProgress(null);
    }
  }

  async function remove(field: Field) {
    setError(null);
    const res = await onSave(field, null);
    if (res.ok) setUrls((u) => ({ ...u, [field]: null }));
    else setError(res.error ?? 'That did not save.');
  }

  const fileInput = (ref: React.RefObject<HTMLInputElement>, field: Field) => (
    <input
      ref={ref}
      type="file"
      accept="image/*"
      className="sr-only"
      tabIndex={-1}
      onChange={(e) => {
        const f = e.target.files?.[0];
        if (f) setEditing({ field, source: f });
        e.target.value = '';
      }}
    />
  );

  const busy = progress !== null;
  const pill =
    'k-chip-photo flex h-9 items-center rounded-full px-3.5 text-[13px] font-semibold transition active:scale-95 disabled:opacity-50';
  const soft =
    'flex h-10 items-center rounded-full bg-ink/[0.07] px-4 text-[14px] font-semibold text-ink transition hover:bg-ink/[0.11] active:scale-95 disabled:opacity-50';

  return (
    <div className="w-full">
      {fileInput(pickAvatar, 'avatarUrl')}
      {fileInput(pickBanner, 'bannerUrl')}

      <div className="relative mx-auto w-full max-w-[460px]">
        {/* The cover, in the shape it is saved in. */}
        <div className="relative aspect-[5/4] overflow-hidden rounded-[28px] bg-raised">
          {urls.bannerUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={sized(urls.bannerUrl, 460)} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="k-hero-fallback flex h-full w-full items-center justify-center">
              <span className="flex flex-col items-center gap-2 text-white/85 drop-shadow">
                <ImageIcon size={30} />
                <span className="text-[13px] font-semibold">Add a cover photo</span>
              </span>
            </div>
          )}
          <div className="absolute right-3 top-3 flex gap-2">
            {urls.bannerUrl && (
              <button
                type="button"
                disabled={busy}
                onClick={() => setEditing({ field: 'bannerUrl', source: urls.bannerUrl! })}
                className={pill}
              >
                Adjust
              </button>
            )}
            <button type="button" disabled={busy} onClick={() => pickBanner.current?.click()} className={pill}>
              {urls.bannerUrl ? 'Change cover' : 'Add cover'}
            </button>
          </div>
          {progress?.field === 'bannerUrl' && <Progress pct={progress.pct} />}
        </div>

        {/* The photo, overlapping the cover like on the profile. */}
        <div className="absolute -bottom-12 left-5">
          <div className="relative">
            <span className="k-avatar-ring">
              <Avatar src={urls.avatarUrl} name={displayName} size={104} />
            </span>
            {progress?.field === 'avatarUrl' && (
              <span className="absolute inset-[3px] overflow-hidden rounded-full">
                <Progress pct={progress.pct} />
              </span>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => pickAvatar.current?.click()}
              aria-label="Change profile photo"
              className="absolute bottom-0.5 right-0.5 flex h-9 w-9 items-center justify-center rounded-full border-2 border-bg bg-ink text-bg shadow-md transition active:scale-90"
            >
              <ImageIcon size={17} />
            </button>
          </div>
        </div>
      </div>

      <div className="mx-auto mt-4 flex w-full max-w-[460px] flex-wrap justify-end gap-2 pl-[140px]">
        <button type="button" disabled={busy} onClick={() => pickAvatar.current?.click()} className={soft}>
          {urls.avatarUrl ? 'New photo' : 'Add photo'}
        </button>
        {urls.avatarUrl && (
          <button
            type="button"
            disabled={busy}
            onClick={() => setEditing({ field: 'avatarUrl', source: urls.avatarUrl! })}
            className={soft}
          >
            Adjust
          </button>
        )}
      </div>
      {urls.bannerUrl && (
        <div className="mx-auto mt-2 flex w-full max-w-[460px] justify-end">
          <button
            type="button"
            disabled={busy}
            onClick={() => void remove('bannerUrl')}
            className="text-[13px] font-semibold text-muted hover:text-ink disabled:opacity-50"
          >
            Remove cover
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="mx-auto mt-3 max-w-[460px] text-[13px] font-medium text-red-500">
          {error}
        </p>
      )}

      {editing && (
        <ImageEditor
          source={editing.source}
          title={editing.field === 'avatarUrl' ? 'Profile photo' : 'Cover photo'}
          aspects={editing.field === 'avatarUrl' ? ASPECTS.avatar : ASPECTS.banner}
          circle={editing.field === 'avatarUrl'}
          maxLong={editing.field === 'avatarUrl' ? 1080 : 2400}
          onCancel={() => setEditing(null)}
          onDone={(r) => void save(editing.field, r)}
        />
      )}
    </div>
  );
}

function Progress({ pct }: { pct: number }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-black/45 backdrop-blur-[2px]">
      <span className="text-[13px] font-bold tabular-nums text-white">{Math.max(1, Math.round(pct))}%</span>
    </div>
  );
}
