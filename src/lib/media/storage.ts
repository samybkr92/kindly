import 'server-only';
import { Binary, ObjectId, GridFSBucket, type GridFSFile } from 'mongodb';
import { getDb } from '@/lib/db/client';
import { uploadChunks } from '@/lib/db/collections';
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
  message: { maxBytes: 50 * 1024 * 1024, allows: 'both' },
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

/**
 * A chat attachment must be the sender's own upload, made FOR THIS
 * conversation — not merely any file they own. Returns its real type.
 */
export async function resolveMessageMedia(
  url: string,
  ownerId: string,
  conversationId: string
): Promise<'image' | 'video' | null> {
  const id = mediaIdFromUrl(url);
  if (!id) return null;
  const file = await findMedia(id);
  const meta = file?.metadata as MediaMetadata | undefined;
  if (!file || !meta || meta.ownerId !== ownerId || meta.kind !== 'message') return null;
  if (meta.conversationId !== conversationId) return null;
  return String(file.contentType ?? '').startsWith('video/') ? 'video' : 'image';
}

// ---------------------------------------------------------------------------
// Chunked uploads
//
// A serverless function refuses request bodies over ~4.5MB, which is most
// phone videos. Large files therefore arrive in pieces: each piece is parked
// in uploadChunks (TTL one hour), and a final call joins them and hands the
// whole file to storeMedia — which sniffs, size-checks and stores it exactly
// as a single-request upload would.
// ---------------------------------------------------------------------------

export const CHUNK_BYTES = 3.5 * 1024 * 1024;
const MAX_CHUNKS = Math.ceil(VIDEO_MAX_BYTES / CHUNK_BYTES);

export async function putChunk(
  ownerId: ObjectId,
  uploadId: string,
  index: number,
  bytes: Buffer
): Promise<void> {
  if (!/^[a-f0-9]{24}$/.test(uploadId)) throw new MediaError('Bad upload id.');
  if (!Number.isInteger(index) || index < 0 || index >= MAX_CHUNKS) throw new MediaError('Bad chunk.');
  if (bytes.byteLength === 0 || bytes.byteLength > CHUNK_BYTES) throw new MediaError('Bad chunk size.');

  const col = await uploadChunks();
  const now = new Date();
  await col.updateOne(
    { uploadId, ownerId, index },
    {
      $set: { data: new Binary(bytes), createdAt: now, expiresAt: new Date(now.getTime() + 3600e3) },
      $setOnInsert: { uploadId, ownerId, index },
    },
    { upsert: true }
  );
}

/** Joins an upload's pieces in order. Every piece must be present. */
export async function takeChunks(ownerId: ObjectId, uploadId: string, total: number): Promise<Buffer> {
  if (!/^[a-f0-9]{24}$/.test(uploadId)) throw new MediaError('Bad upload id.');
  if (!Number.isInteger(total) || total < 1 || total > MAX_CHUNKS) throw new MediaError('Bad chunk count.');

  const col = await uploadChunks();
  const rows = await col.find({ uploadId, ownerId }).sort({ index: 1 }).toArray();
  if (rows.length !== total || rows.some((r, i) => r.index !== i)) {
    throw new MediaError('Part of the upload is missing. Try again.');
  }
  await col.deleteMany({ uploadId, ownerId });
  return Buffer.concat(rows.map((r) => Buffer.from(r.data.buffer)));
}

/** Every file one person uploaded (account deletion). Returns how many. */
export async function deleteAllMediaOf(ownerId: string): Promise<number> {
  const gfs = await bucket();
  const files = await gfs.find({ 'metadata.ownerId': ownerId }).project({ _id: 1 }).toArray();
  for (const f of files) {
    try {
      await gfs.delete(f._id);
    } catch {
      /* Already gone. */
    }
  }
  return files.length;
}

/** Extracts an id from a /api/media/<id> url, for deletes. */
export function mediaIdFromUrl(url: string): ObjectId | null {
  const m = /^\/api\/media\/([0-9a-fA-F]{24})$/.exec(url);
  return m && ObjectId.isValid(m[1]) ? new ObjectId(m[1]) : null;
}
