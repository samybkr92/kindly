import { ObjectId } from 'mongodb';
import { Readable } from 'node:stream';
import { getSessionUserId } from '@/lib/auth/session';
import { assertConversationParticipant } from '@/lib/auth/guards';
import { findMedia, openMedia, type MediaMetadata } from '@/lib/media/storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Serves stored media.
 *
 * Most media is public, because posts, avatars and boards are public. Message
 * attachments are the exception: they carry a conversationId and are gated on
 * participation, the same rule that protects the messages themselves. Without
 * that check a private photo would be readable by anyone who guessed its id.
 */
export async function GET(req: Request, { params }: { params: { fileId: string } }) {
  if (!ObjectId.isValid(params.fileId)) {
    return new Response('Not found', { status: 404 });
  }
  const fileId = new ObjectId(params.fileId);

  const file = await findMedia(fileId);
  if (!file) return new Response('Not found', { status: 404 });

  const meta = (file.metadata ?? {}) as Partial<MediaMetadata>;

  if (meta.kind === 'message') {
    const viewerId = await getSessionUserId();
    if (!viewerId || !meta.conversationId || !ObjectId.isValid(meta.conversationId)) {
      return new Response('Not found', { status: 404 });
    }
    try {
      await assertConversationParticipant(new ObjectId(meta.conversationId), viewerId);
    } catch {
      return new Response('Not found', { status: 404 });
    }
  }

  const contentType = file.contentType ?? 'application/octet-stream';
  const total = file.length;

  // Ids are unique per upload and content never changes under one, so this can
  // be cached hard. Private message media is no-store so a shared proxy cannot
  // hold a copy past a block.
  const cacheControl =
    meta.kind === 'message' ? 'private, no-store' : 'public, max-age=31536000, immutable';

  // Media is user-supplied; never let a browser sniff it into something
  // executable, and give it no privileges of its own.
  const hardening = {
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; sandbox",
  };

  // Range support, so <video> can seek instead of downloading the whole file.
  const rangeHeader = req.headers.get('range');
  if (rangeHeader && contentType.startsWith('video/')) {
    const m = /bytes=(\d*)-(\d*)/.exec(rangeHeader);
    if (m) {
      const start = m[1] ? Number(m[1]) : 0;
      const end = m[2] ? Math.min(Number(m[2]), total - 1) : total - 1;

      if (Number.isNaN(start) || start >= total || end < start) {
        return new Response('Range not satisfiable', {
          status: 416,
          headers: { 'Content-Range': `bytes */${total}` },
        });
      }

      const partial = await openMedia(fileId, { start, end });
      return new Response(Readable.toWeb(partial as Readable) as ReadableStream, {
        status: 206,
        headers: {
          ...hardening,
          'Content-Type': contentType,
          'Content-Length': String(end - start + 1),
          'Content-Range': `bytes ${start}-${end}/${total}`,
          'Accept-Ranges': 'bytes',
          'Cache-Control': cacheControl,
        },
      });
    }
  }

  const stream = await openMedia(fileId);
  return new Response(Readable.toWeb(stream as Readable) as ReadableStream, {
    headers: {
      ...hardening,
      'Content-Type': contentType,
      'Content-Length': String(total),
      'Accept-Ranges': 'bytes',
      'Cache-Control': cacheControl,
    },
  });
}
