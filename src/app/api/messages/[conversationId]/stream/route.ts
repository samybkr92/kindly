import { ObjectId } from 'mongodb';
import { getSessionUserId } from '@/lib/auth/session';
import { assertConversationParticipant } from '@/lib/auth/guards';
import { getDb } from '@/lib/db/client';
import { toPublicMessage } from '@/lib/db/dto';
import type { MessageDoc } from '@/lib/db/types';
import { COLLECTIONS } from '@/lib/db/names';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
// Vercel caps a streaming function; the client reconnects when it ends.
export const maxDuration = 300;

/**
 * Realtime message delivery over SSE, backed by a MongoDB change stream.
 *
 * Participation is verified BEFORE the stream opens, and the pipeline is pinned
 * to this one conversation id — a change stream is a firehose over the whole
 * collection, so that $match is doing real security work, not just saving
 * bandwidth.
 */
export async function GET(
  req: Request,
  { params }: { params: { conversationId: string } }
) {
  const viewerId = await getSessionUserId();
  if (!viewerId) return new Response('Unauthorized', { status: 401 });

  if (!ObjectId.isValid(params.conversationId)) {
    return new Response('Not found', { status: 404 });
  }
  const conversationId = new ObjectId(params.conversationId);

  try {
    await assertConversationParticipant(conversationId, viewerId);
  } catch {
    return new Response('Not found', { status: 404 });
  }

  const db = await getDb();
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      let finished = false;

      const send = (event: string, data: unknown) => {
        if (finished) return;
        try {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {
          finished = true;
        }
      };

      const changeStream = db.collection<MessageDoc>(COLLECTIONS.messages).watch(
        [{ $match: { 'fullDocument.conversationId': conversationId, operationType: 'insert' } }],
        { fullDocument: 'updateLookup' }
      );

      // Proxies buffer a silent stream and eventually drop it.
      const heartbeat = setInterval(() => send('ping', Date.now()), 25_000);

      const teardown = () => {
        if (finished) return;
        finished = true;
        clearInterval(heartbeat);
        void changeStream.close().catch(() => {});
        try {
          controller.close();
        } catch {
          /* already ended */
        }
      };

      req.signal.addEventListener('abort', teardown);
      send('open', { conversationId: params.conversationId });

      try {
        for await (const change of changeStream) {
          if (finished) break;
          const doc = (change as { fullDocument?: MessageDoc }).fullDocument;
          if (doc) send('message', toPublicMessage(doc, viewerId));
        }
      } catch (err) {
        // Change streams require a replica set. Atlas always is one, but a
        // standalone local mongod is not — and EventSource retries forever by
        // default, so without this the client hammers a endpoint that can
        // never work. Tell it to stop instead.
        const code = (err as { code?: number }).code;
        if (code === 40573) {
          send('unsupported', {
            reason: 'This deployment does not support change streams (needs a replica set).',
          });
          console.warn(
            '[sse] change streams unavailable — MongoDB is not a replica set. ' +
              'Live message delivery is disabled; sending and reloading still work.'
          );
        } else {
          // A transient hiccup: let EventSource reconnect normally.
          console.error('[sse] change stream ended', err);
        }
      } finally {
        teardown();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
