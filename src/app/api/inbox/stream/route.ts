import { getSessionUserId } from '@/lib/auth/session';
import { getDb } from '@/lib/db/client';
import { COLLECTIONS } from '@/lib/db/names';
import type { ConversationDoc } from '@/lib/db/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/**
 * Tells an open inbox that one of the viewer's threads changed (a new
 * message bumps lastMessageAt), so the list can refetch itself. It carries no
 * content — only "go look" — and is pinned to threads the viewer is in.
 */
export async function GET(req: Request) {
  const viewerId = await getSessionUserId();
  if (!viewerId) return new Response('Unauthorized', { status: 401 });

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

      const changeStream = db.collection<ConversationDoc>(COLLECTIONS.conversations).watch(
        [{ $match: { 'fullDocument.participantIds': viewerId, operationType: { $in: ['insert', 'update'] } } }],
        { fullDocument: 'updateLookup' }
      );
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
      send('open', {});

      try {
        for await (const change of changeStream) {
          if (finished) break;
          const d = (change as { fullDocument?: ConversationDoc | null }).fullDocument;
          if (d) send('changed', { id: d._id.toHexString() });
        }
      } catch (err) {
        // Closed by our own teardown (the tab went away): nothing to report.
        if (finished) return;
        if ((err as { code?: number }).code === 40573) send('unsupported', {});
        else console.error('[inbox/stream] ended', err);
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
