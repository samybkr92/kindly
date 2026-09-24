import { getSessionUserId } from '@/lib/auth/session';
import { getDb } from '@/lib/db/client';
import { COLLECTIONS } from '@/lib/db/names';
import type { CallSignalDoc } from '@/lib/db/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
// Vercel caps a streaming function; EventSource reconnects when it ends.
export const maxDuration = 300;

/**
 * The viewer's call signals, live, over SSE — so an incoming call rings on
 * whatever page they're on. The change stream is pinned to signals addressed
 * TO this user; like the message stream, that $match is doing security work.
 */
export async function GET(req: Request) {
  const viewerId = await getSessionUserId();
  if (!viewerId) return new Response('Unauthorized', { status: 401 });

  const db = await getDb();
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      let finished = false;
      const send = (event: string, data: unknown, id?: string) => {
        if (finished) return;
        try {
          const head = id !== undefined ? `id: ${id}\n` : '';
          controller.enqueue(encoder.encode(`${head}event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {
          finished = true;
        }
      };

      // Vercel ends this stream every few minutes and EventSource reconnects.
      // Each event carries the change stream's resume token as its SSE id, so
      // the reconnect resumes exactly where it stopped: a ring or an answer
      // sent during the gap is still delivered.
      const lastId = req.headers.get('last-event-id') ?? '';
      const resumeAfter = /^[0-9A-Fa-f]{16,4096}$/.test(lastId) ? { _data: lastId } : undefined;

      const changeStream = db.collection<CallSignalDoc>(COLLECTIONS.callSignals).watch(
        [{ $match: { 'fullDocument.toId': viewerId, operationType: 'insert' } }],
        { fullDocument: 'updateLookup', ...(resumeAfter ? { resumeAfter } : {}) }
      );
      const token = () => (changeStream.resumeToken as { _data?: string } | null)?._data;
      const heartbeat = setInterval(() => send('ping', Date.now(), token()), 25_000);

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
      send('open', {});

      try {
        for await (const change of changeStream) {
          if (finished) break;
          const d = (change as { fullDocument?: CallSignalDoc }).fullDocument;
          if (!d) continue;
          send(
            'signal',
            {
              callId: d.callId,
              conversationId: d.conversationId.toHexString(),
              kind: d.kind,
              media: d.media,
              payload: d.payload ?? null,
              from: { id: d.fromId.toHexString(), ...d.from },
            },
            (change._id as { _data?: string })?._data
          );
        }
      } catch (err) {
        // Closed by our own teardown (the tab went away): nothing to report.
        if (finished) return;
        if ((err as { code?: number }).code === 40573) {
          send('unsupported', { reason: 'Change streams need a replica set.' });
        } else if (resumeAfter) {
          // The token has aged out; forget it so the next connect starts fresh.
          send('reset', {}, '');
        } else {
          console.error('[calls/stream] ended', err);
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
