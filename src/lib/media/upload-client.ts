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

/**
 * Sized for today's screens at 3x density: a profile photo shown full-width
 * as a cover, a story filling a tall phone. The old caps (a 512px, 300KB
 * avatar) looked soft the moment a photo was shown large.
 */
export const COMPRESSION: Record<UploadKind, { maxWidthOrHeight: number; maxSizeMB: number }> = {
  avatar:  { maxWidthOrHeight: 1080, maxSizeMB: 0.9 },
  banner:  { maxWidthOrHeight: 2400, maxSizeMB: 2.4 },
  post:    { maxWidthOrHeight: 2160, maxSizeMB: 2.6 },
  story:   { maxWidthOrHeight: 1920, maxSizeMB: 2.2 },
  message: { maxWidthOrHeight: 2048, maxSizeMB: 1.8 },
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
  extra?: {
    conversationId?: string;
    /**
     * Already sized and encoded by the photo editor: upload as-is. A second
     * lossy pass would only soften what the editor carefully produced.
     */
    prepared?: boolean;
  }
): Promise<UploadResult> {
  // iOS sometimes reports an empty type for HEIC; fall back to the extension.
  const type = file.type || guessTypeFromName(file.name);
  const isImage = IMAGE_MIME.includes(type);
  const isVideo = VIDEO_MIME.includes(type);

  if (!isImage && !isVideo) {
    throw new UploadError('Choose a JPEG, PNG, WebP, MP4, WebM or MOV file.');
  }
  if (isVideo && kind !== 'post' && kind !== 'story' && kind !== 'message') {
    throw new UploadError('That field only takes images.');
  }
  if (isVideo) await assertVideoDuration(file, kind === 'story' ? 45 : 90);

  onProgress?.(5);

  let payload: Blob = file;
  let filename = file.name || 'upload';

  if (isImage && !extra?.prepared) {
    const opts = COMPRESSION[kind];
    payload = await imageCompression(file, {
      maxWidthOrHeight: opts.maxWidthOrHeight,
      maxSizeMB: opts.maxSizeMB,
      initialQuality: 0.9,
      useWebWorker: true,
      fileType: 'image/webp',
    });
    filename = 'upload.webp';
  }

  onProgress?.(25);

  // Past what one serverless request will carry: send it in pieces.
  if (payload.size > CHUNK_BYTES) {
    return uploadInChunks(payload, kind, (pct) => onProgress?.(25 + Math.round(pct * 72)), extra);
  }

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

/** Matches the server's piece size, which fits under the ~4.5MB request cap. */
const CHUNK_BYTES = 3.5 * 1024 * 1024;

async function uploadInChunks(
  payload: Blob,
  kind: UploadKind,
  onProgress: (pct: number) => void,
  extra?: { conversationId?: string }
): Promise<UploadResult> {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const uploadId = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  const total = Math.ceil(payload.size / CHUNK_BYTES);

  for (let i = 0; i < total; i++) {
    const form = new FormData();
    form.append('uploadId', uploadId);
    form.append('index', String(i));
    form.append('chunk', payload.slice(i * CHUNK_BYTES, (i + 1) * CHUNK_BYTES), 'chunk');
    await sendChunk(form, (pct) => onProgress((i + pct) / total));
  }

  const res = await fetch('/api/uploads/complete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uploadId, total, kind, conversationId: extra?.conversationId }),
  });
  const parsed = (await res.json().catch(() => ({}))) as Partial<UploadResult> & { error?: string };
  if (!res.ok || !parsed.url || !parsed.mediaType) {
    throw new UploadError(parsed.error ?? 'That upload failed.');
  }
  onProgress(1);
  return { url: parsed.url, mediaType: parsed.mediaType };
}

/** One piece; resolves on any 2xx (the piece endpoint returns no file yet). */
function sendChunk(body: FormData, onProgress: (pct: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/uploads/chunk');
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(e.loaded / e.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      let message = 'That upload failed.';
      try {
        message = (JSON.parse(xhr.responseText) as { error?: string }).error ?? message;
      } catch {
        /* keep the generic message */
      }
      reject(new UploadError(message));
    };
    xhr.onerror = () => reject(new UploadError('Network error during upload.'));
    xhr.send(body);
  });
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
