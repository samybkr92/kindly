import { NextResponse } from 'next/server';
import { getSessionUserId } from '@/lib/auth/session';
import { consumeRateLimit } from '@/lib/auth/rate-limit';
import { MediaError, putChunk } from '@/lib/media/storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * One piece of a large upload (see "Chunked uploads" in media/storage). The
 * rate limit is charged once per file, on its first piece, so a 50MB video
 * costs the same as a photo.
 */
export async function POST(req: Request) {
  try {
    const userId = await getSessionUserId();
    if (!userId) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });

    const form = await req.formData();
    const uploadId = String(form.get('uploadId') ?? '');
    const index = Number(form.get('index'));
    const chunk = form.get('chunk');
    if (!(chunk instanceof Blob)) return NextResponse.json({ error: 'No data.' }, { status: 400 });

    if (index === 0) await consumeRateLimit('upload', userId.toHexString());
    await putChunk(userId, uploadId, index, Buffer.from(await chunk.arrayBuffer()));
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof MediaError) return NextResponse.json({ error: err.message }, { status: err.status });
    if (err && typeof err === 'object' && 'status' in err) {
      const e = err as { status: number; message: string };
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    console.error('[uploads/chunk]', err);
    return NextResponse.json({ error: 'That upload failed.' }, { status: 500 });
  }
}
