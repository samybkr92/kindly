import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { z } from 'zod';
import { getSessionUserId } from '@/lib/auth/session';
import { consumeRateLimit } from '@/lib/auth/rate-limit';
import { sendSignal } from '@/lib/db/repositories/calls';
import { CALL_MEDIA, CALL_SIGNALS } from '@/lib/validation/schemas';
import { notifyCall } from '@/lib/db/repositories/notifications';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const bodySchema = z.object({
  conversationId: z.string().refine((v) => ObjectId.isValid(v)),
  callId: z.string().regex(/^[A-Za-z0-9-]{8,64}$/),
  kind: z.enum(CALL_SIGNALS),
  media: z.enum(CALL_MEDIA),
  payload: z.string().max(20000).optional(),
});

/** Relays one signalling message to the other person in the conversation. */
export async function POST(req: Request) {
  try {
    const userId = await getSessionUserId();
    if (!userId) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
    await consumeRateLimit('signal', userId.toHexString());

    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'Invalid signal.' }, { status: 400 });

    const conversationId = new ObjectId(parsed.data.conversationId);
    await sendSignal(userId, { ...parsed.data, conversationId });
    if (parsed.data.kind === 'ring') notifyCall(userId, conversationId, parsed.data.media);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err && typeof err === 'object' && 'status' in err) {
      const e = err as { status: number; message: string };
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    console.error('[calls/signal]', err);
    return NextResponse.json({ error: 'Signal failed.' }, { status: 500 });
  }
}
