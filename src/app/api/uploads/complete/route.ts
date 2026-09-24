import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { z } from 'zod';
import { getSessionUserId } from '@/lib/auth/session';
import { assertConversationParticipant } from '@/lib/auth/guards';
import { MediaError, storeMedia, takeChunks, type MediaKind } from '@/lib/media/storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const bodySchema = z.object({
  uploadId: z.string().regex(/^[a-f0-9]{24}$/),
  total: z.number().int().min(1).max(32),
  kind: z.enum(['post', 'story', 'message']),
  conversationId: z.string().optional(),
});

/**
 * Joins a chunked upload and stores it. From here it is an ordinary upload:
 * storeMedia sniffs the real type from the bytes and enforces the caps, and
 * message attachments are tied to a conversation the uploader belongs to.
 */
export async function POST(req: Request) {
  try {
    const userId = await getSessionUserId();
    if (!userId) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });

    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'Invalid upload.' }, { status: 400 });
    const { uploadId, total, kind, conversationId } = parsed.data;

    let conv: string | undefined;
    if (kind === 'message') {
      if (!conversationId || !ObjectId.isValid(conversationId)) {
        return NextResponse.json({ error: 'Invalid conversation.' }, { status: 400 });
      }
      await assertConversationParticipant(new ObjectId(conversationId), userId);
      conv = conversationId;
    }

    const bytes = await takeChunks(userId, uploadId, total);
    const stored = await storeMedia(bytes, {
      kind: kind as MediaKind,
      ownerId: userId.toHexString(),
      ...(conv ? { conversationId: conv } : {}),
    });

    return NextResponse.json({
      url: stored.url,
      mediaType: stored.mediaType,
      contentType: stored.contentType,
      size: bytes.byteLength,
    });
  } catch (err) {
    if (err instanceof MediaError) return NextResponse.json({ error: err.message }, { status: err.status });
    if (err && typeof err === 'object' && 'status' in err) {
      const e = err as { status: number; message: string };
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    console.error('[uploads/complete]', err);
    return NextResponse.json({ error: 'That upload failed.' }, { status: 500 });
  }
}
