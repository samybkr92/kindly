import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { z } from 'zod';
import { getSessionUserId } from '@/lib/auth/session';
import { assertConversationParticipant } from '@/lib/auth/guards';
import { consumeRateLimit } from '@/lib/auth/rate-limit';
import { MediaError, storeMedia, type MediaKind } from '@/lib/media/storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const kindSchema = z.enum(['avatar', 'banner', 'post', 'story', 'message']);

/**
 * Single-step upload: the file is posted here, validated by its actual bytes,
 * and written to GridFS.
 *
 * This replaced a presign/commit pair against S3. One round trip is simpler and
 * removes an entire external dependency; the cost is that the bytes pass
 * through the server, which on a serverless host caps the practical size at
 * roughly 4.5MB per request. Images are compressed client-side well below that.
 * Long video is the reason to reintroduce an object store later.
 */
export async function POST(req: Request) {
  try {
    const userId = await getSessionUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
    }

    await consumeRateLimit('upload', userId.toHexString());

    const form = await req.formData();
    const file = form.get('file');
    const parsedKind = kindSchema.safeParse(form.get('kind'));

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No file received.' }, { status: 400 });
    }
    if (!parsedKind.success) {
      return NextResponse.json({ error: 'Invalid upload kind.' }, { status: 400 });
    }
    const kind = parsedKind.data as MediaKind;

    // Message attachments are private to a thread, so the uploader has to be a
    // participant — checked here, before anything is stored.
    let conversationId: string | undefined;
    if (kind === 'message') {
      const raw = String(form.get('conversationId') ?? '');
      if (!ObjectId.isValid(raw)) {
        return NextResponse.json({ error: 'Invalid conversation.' }, { status: 400 });
      }
      await assertConversationParticipant(new ObjectId(raw), userId);
      conversationId = raw;
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const stored = await storeMedia(bytes, {
      kind,
      ownerId: userId.toHexString(),
      ...(conversationId ? { conversationId } : {}),
    });

    return NextResponse.json({
      url: stored.url,
      mediaType: stored.mediaType,
      contentType: stored.contentType,
      size: bytes.byteLength,
    });
  } catch (err) {
    if (err instanceof MediaError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    if (err && typeof err === 'object' && 'status' in err) {
      const e = err as { status: number; message: string };
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    console.error('[uploads]', err);
    return NextResponse.json({ error: 'That upload failed.' }, { status: 500 });
  }
}
