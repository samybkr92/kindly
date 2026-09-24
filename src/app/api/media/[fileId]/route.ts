import { ObjectId } from 'mongodb';
import { Readable } from 'node:stream';
import { getSessionUserId } from '@/lib/auth/session';
import { assertConversationParticipant } from '@/lib/auth/guards';
import { findMedia, openMedia, type MediaMetadata } from '@/lib/media/storage';
import { MEDIA_WIDTHS } from '@/lib/media/src';
import sharp from 'sharp';

async function readAll(stream: NodeJS.ReadableStream): Promise<Buffer> {
  const parts: Buffer[] = [];
  for await (const chunk of stream) parts.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
  return Buffer.concat(parts);
}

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
  // be cached hard. Private message media is `private`: the viewer's own
  // browser may keep it (so a thread doesn't re-download every photo), but no
  // shared cache or CDN ever holds a copy past a block.
  const cacheControl =
    meta.kind === 'message' ? 'private, max-age=31536000, immutable' : 'public, max-age=31536000, immutable';

  // Media is user-supplied; never let a browser sniff it into something
  // executable, and give it no privileges of its own.
  const hardening = {
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; sandbox",
  };

  // ?w= serves a photo at the size it is shown: an avatar in a list needs a
  // 160px image, not the 1080px original. Only a fixed set of widths is
  // allowed, so the CDN caches a handful of variants instead of one per pixel.
  const w = Number(new URL(req.url).searchParams.get('w'));
  if (contentType.startsWith('image/') && MEDIA_WIDTHS.includes(w)) {
    const original = await readAll(await openMedia(fileId));
    const { width = 0 } = await sharp(original).metadata();
    // Already that small or smaller: the original, untouched — re-encoding it
    // could only lose quality.
    const body =
      width > w
        ? await sharp(original).rotate().resize({ width: w }).webp({ quality: 82, effort: 4 }).toBuffer()
        : original;
    return new Response(new Uint8Array(body), {
      headers: {
        ...hardening,
        'Content-Type': width > w ? 'image/webp' : contentType,
        'Content-Length': String(body.length),
        'Cache-Control': cacheControl,
      },
    });
  }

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
