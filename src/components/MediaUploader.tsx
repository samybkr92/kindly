'use client';

import { useRef, useState } from 'react';
import { uploadMedia, UploadError, type UploadKind, type UploadResult } from '@/lib/media/upload-client';
import { Banner, Button } from './ui/primitives';

/**
 * File picker + upload progress. Compression happens client-side, so a phone
 * photo becomes a ~200KB WebP before a byte leaves the device.
 */
export function MediaUploader({
  kind,
  accept,
  label = 'Choose a file',
  onUploaded,
  currentUrl,
  conversationId,
}: {
  kind: UploadKind;
  accept?: string;
  label?: string;
  onUploaded: (result: UploadResult) => void;
  currentUrl?: string | null;
  /** Required for kind="message": the thread the attachment belongs to. */
  conversationId?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(currentUrl ?? null);
  const [previewType, setPreviewType] = useState<'image' | 'video'>('image');

  const allowsVideo = kind === 'post' || kind === 'story';
  const acceptAttr = accept ?? (allowsVideo
    ? 'image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime'
    : 'image/jpeg,image/png,image/webp');

  async function handleFile(file: File) {
    setError(null);
    setProgress(0);
    try {
      const result = await uploadMedia(file, kind, setProgress, { conversationId });
      setPreview(result.url);
      setPreviewType(result.mediaType);
      onUploaded(result);
    } catch (err) {
      setError(err instanceof UploadError ? err.message : 'That upload failed.');
    } finally {
      setProgress(null);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <input
        ref={inputRef}
        type="file"
        accept={acceptAttr}
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleFile(f);
          e.target.value = '';
        }}
      />

      {preview && (
        <div className="overflow-hidden rounded-xl border border-line bg-ink/5">
          {previewType === 'video' ? (
            <video src={preview} className="max-h-72 w-full object-cover" controls playsInline />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="" className="max-h-72 w-full object-cover" />
          )}
        </div>
      )}

      <Button
        type="button"
        variant="ghost"
        onClick={() => inputRef.current?.click()}
        disabled={progress !== null}
      >
        {progress !== null ? `Uploading ${progress}%` : preview ? 'Replace' : label}
      </Button>

      {progress !== null && (
        <div className="h-1 overflow-hidden rounded-full bg-ink/10">
          <div className="h-full bg-accent transition-[width]" style={{ width: `${progress}%` }} />
        </div>
      )}

      {error && <Banner kind="error">{error}</Banner>}
    </div>
  );
}
