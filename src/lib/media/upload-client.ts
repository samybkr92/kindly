'use client';

import imageCompression from 'browser-image-compression';

/**
 * Browser upload: compress, then POST to /api/uploads.
 *
 * Compression is not only about size — re-encoding strips EXIF, so GPS
 * coordinates embedded in a phone photo never leave the device.
 */

export type UploadKind = 'avatar' | 'banner' | 'post' | 'story' | 'message';

export interface UploadResult {
  url: string;
  mediaType: 'image' | 'video';
}

const IMAGE_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
const VIDEO_MIME = ['video/mp4', 'video/webm', 'video/quicktime'];

const COMPRESSION: Record<UploadKind, { maxWidthOrHeight: number; maxSizeMB: number }> = {
  avatar:  { maxWidthOrHeight: 512,  maxSizeMB: 0.3 },
  banner:  { maxWidthOrHeight: 1600, maxSizeMB: 1.0 },
  post:    { maxWidthOrHeight: 2048, maxSizeMB: 1.8 },
  story:   { maxWidthOrHeight: 1440, maxSizeMB: 1.2 },
  message: { maxWidthOrHeight: 1600, maxSizeMB: 0.8 },
};

export class UploadError extends Error {}

/** Rejects a video longer than the cap, reading duration from its metadata. */
async function assertVideoDuration(file: File, maxSeconds: number): Promise<void> {
  const url = URL.createObjectURL(file);
  try {
    const duration = await new Promise<number>((resolve, reject) => {
      const el = document.createElement('video');
      el.preload = 'metadata';
      el.onloadedmetadata = () => resolve(el.duration);
      el.onerror = () => reject(new UploadError('That video could not be read.'));
      el.src = url;
    });
    if (Number.isFinite(duration) && duration > maxSeconds) {
      throw new UploadError(`Videos must be ${maxSeconds} seconds or shorter.`);
    }
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function uploadMedia(
  file: File,
  kind: UploadKind,
  onProgress?: (pct: number) => void,
  extra?: { conversationId?: string }
): Promise<UploadResult> {
  // iOS sometimes reports an empty type for HEIC; fall back to the extension.
  const type = file.type || guessTypeFromName(file.name);
  const isImage = IMAGE_MIME.includes(type);
  const isVideo = VIDEO_MIME.includes(type);

  if (!isImage && !isVideo) {
    throw new UploadError('Choose a JPEG, PNG, WebP, MP4, WebM or MOV file.');
  }
  if (isVideo && kind !== 'post' && kind !== 'story') {
    throw new UploadError('That field only takes images.');
  }
  if (isVideo) await assertVideoDuration(file, 90);

  onProgress?.(5);

  let payload: Blob = file;
  let filename = file.name || 'upload';

  if (isImage) {
    const opts = COMPRESSION[kind];
    payload = await imageCompression(file, {
      maxWidthOrHeight: opts.maxWidthOrHeight,
      maxSizeMB: opts.maxSizeMB,
      useWebWorker: true,
      fileType: 'image/webp',
    });
    filename = 'upload.webp';
  }

  onProgress?.(25);

  const form = new FormData();
  form.append('file', payload, filename);
  form.append('kind', kind);
  if (extra?.conversationId) form.append('conversationId', extra.conversationId);

  const result = await postWithProgress('/api/uploads', form, (pct) =>
    onProgress?.(25 + Math.round(pct * 70))
  );

  onProgress?.(100);
  return result;
}

function guessTypeFromName(name: string): string {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  const map: Record<string, string> = {
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp',
    heic: 'image/heic', heif: 'image/heif',
    mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime',
  };
  return map[ext] ?? '';
}

/** XHR rather than fetch, because fetch cannot report upload progress. */
function postWithProgress(
  url: string,
  body: FormData,
  onProgress: (pct: number) => void
): Promise<UploadResult> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(e.loaded / e.total);
    };

    xhr.onload = () => {
      let parsed: { url?: string; mediaType?: 'image' | 'video'; error?: string } = {};
      try {
        parsed = JSON.parse(xhr.responseText);
      } catch {
        return reject(new UploadError('The server returned an unexpected response.'));
      }
      if (xhr.status >= 200 && xhr.status < 300 && parsed.url && parsed.mediaType) {
        resolve({ url: parsed.url, mediaType: parsed.mediaType });
      } else {
        reject(new UploadError(parsed.error ?? 'That upload failed.'));
      }
    };

    xhr.onerror = () => reject(new UploadError('Network error during upload.'));
    xhr.send(body);
  });
}
