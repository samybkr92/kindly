import 'server-only';
import { ObjectId, GridFSBucket, type GridFSFile } from 'mongodb';
import { getDb } from '@/lib/db/client';
import { sniffMime, isImage, type SniffedType } from './sniff';

/**
 * Media storage, backed by GridFS.
 *
 * Media lives in MongoDB itself rather than an object store. That is a
 * deliberate trade: GridFS is slower than a CDN at scale, but it needs no
 * second service, no credentials and no bucket — the app works the moment
 * MONGODB_URI is set. Swapping in S3/R2 later means reimplementing the three
 * functions below and nothing else, because every caller goes through them.
 */

export const MEDIA_KINDS = {
  avatar: { maxBytes: 10 * 1024 * 1024, allows: 'image' },
  banner: { maxBytes: 10 * 1024 * 1024, allows: 'image' },
  post: { maxBytes: 50 * 1024 * 1024, allows: 'both' },
  story: { maxBytes: 50 * 1024 * 1024, allows: 'both' },
  message: { maxBytes: 10 * 1024 * 1024, allows: 'image' },
} as const;

export type MediaKind = keyof typeof MEDIA_KINDS;

export const IMAGE_MAX_BYTES = 10 * 1024 * 1024;
export const VIDEO_MAX_BYTES = 50 * 1024 * 1024;

const BUCKET = 'media';

export interface MediaMetadata {
  ownerId: string;
  kind: MediaKind;
  /** Present only for message media, which is not public. */
  conversationId?: string;
}

async function bucket(): Promise<GridFSBucket> {
  const db = await getDb();
  return new GridFSBucket(db, { bucketName: BUCKET });
}

export class MediaError extends Error {
  readonly status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

/**
 * Validates and stores an upload.
 *
 * The browser-supplied Content-Type is ignored entirely — it is
 * attacker-controlled. The stored type comes from sniffing the actual bytes,
 * which is the only check that means anything.
 */
export async function storeMedia(
  bytes: Buffer,
  opts: { kind: MediaKind; ownerId: string; conversationId?: string }
): Promise<{ id: string; url: string; mediaType: 'image' | 'video'; contentType: SniffedType }> {
  const spec = MEDIA_KINDS[opts.kind];

  const actual = sniffMime(bytes.subarray(0, 16));
  if (!actual) {
    throw new MediaError('That file is not a supported image or video.', 415);
  }

  const asImage = isImage(actual);
  if (spec.allows === 'image' && !asImage) {
    throw new MediaError('That field only takes images.', 415);
  }

  // Images keep the tighter cap even where video is allowed.
  const cap = asImage ? IMAGE_MAX_BYTES : VIDEO_MAX_BYTES;
  if (bytes.byteLength > cap) {
    throw new MediaError(
      `That file is too large (max ${Math.round(cap / 1024 / 1024)}MB).`,
      413
    );
  }

  const metadata: MediaMetadata = {
    ownerId: opts.ownerId,
    kind: opts.kind,
    ...(opts.conversationId ? { conversationId: opts.conversationId } : {}),
  };

  const gfs = await bucket();
  const id = new ObjectId();

  await new Promise<void>((resolve, reject) => {
    const stream = gfs.openUploadStreamWithId(id, `${opts.kind}-${id.toHexString()}`, {
      contentType: actual,
      metadata,
    });
    stream.on('error', reject);
    stream.on('finish', () => resolve());
    stream.end(bytes);
  });

  return {
    id: id.toHexString(),
    url: `/api/media/${id.toHexString()}`,
    mediaType: asImage ? 'image' : 'video',
    contentType: actual,
  };
}

export async function findMedia(fileId: ObjectId): Promise<GridFSFile | null> {
  const gfs = await bucket();
  const [file] = await gfs.find({ _id: fileId }, { limit: 1 }).toArray();
  return file ?? null;
}

/** Byte stream for a stored file. Range-aware so video can seek. */
export async function openMedia(
  fileId: ObjectId,
  range?: { start: number; end: number }
): Promise<NodeJS.ReadableStream> {
  const gfs = await bucket();
  return range
    ? gfs.openDownloadStream(fileId, { start: range.start, end: range.end + 1 })
    : gfs.openDownloadStream(fileId);
}

export async function deleteMedia(fileId: ObjectId): Promise<void> {
  const gfs = await bucket();
  try {
    await gfs.delete(fileId);
  } catch {
    // Already gone. A failed cleanup must not mask the caller's real error.
  }
}

/**
 * Resolves attached media URLs against what was actually uploaded.
 *
 * A post or story may only attach files its author uploaded, for that purpose
 * — otherwise anyone could publish someone else's upload (including a private
 * message attachment) by pasting its URL. The returned types come from the
 * sniffed bytes stored with the file, never from the client's claim.
 *
 * Returns null if any URL is foreign, missing, or of the wrong kind.
 */
export async function resolveOwnMedia(
  urls: string[],
  ownerId: string,
  kinds: MediaKind[]
): Promise<{ url: string; type: 'image' | 'video' }[] | null> {
  const ids = urls.map(mediaIdFromUrl);
  if (ids.some((id) => !id)) return null;

  const gfs = await bucket();
  const files = await gfs.find({ _id: { $in: ids as ObjectId[] } }).toArray();
  const byId = new Map(files.map((f) => [f._id.toHexString(), f]));

  const out: { url: string; type: 'image' | 'video' }[] = [];
  for (const [i, id] of ids.entries()) {
    const file = byId.get(id!.toHexString());
    const meta = file?.metadata as MediaMetadata | undefined;
    if (!file || !meta || meta.ownerId !== ownerId || !kinds.includes(meta.kind)) return null;
    out.push({
      url: urls[i],
      type: String(file.contentType ?? '').startsWith('video/') ? 'video' : 'image',
    });
  }
  return out;
}

/** Extracts an id from a /api/media/<id> url, for deletes. */
export function mediaIdFromUrl(url: string): ObjectId | null {
  const m = /^\/api\/media\/([0-9a-fA-F]{24})$/.exec(url);
  return m && ObjectId.isValid(m[1]) ? new ObjectId(m[1]) : null;
}
