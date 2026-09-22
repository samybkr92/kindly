'use client';

import { useEffect, useRef, useState } from 'react';
import { useFormState } from 'react-dom';
import type { ProfileMini, PublicMessage } from '@/lib/db/dto';
import { sendMessageAction } from '@/app/actions/messages';
import { Banner, Input, SubmitButton } from '@/components/ui/primitives';

/**
 * A DM thread.
 *
 * Live updates arrive over SSE backed by a change stream. The connection is
 * expected to drop — serverless caps streaming duration — so EventSource's own
 * reconnect is relied on, and messages are keyed by id so a replay after
 * reconnect cannot duplicate anything already on screen.
 */
export function Thread({
  conversationId,
  initial,
  other,
  blocked,
}: {
  conversationId: string;
  initial: PublicMessage[];
  other: ProfileMini;
  blocked: boolean;
}) {
  const [messages, setMessages] = useState(initial);
  const [live, setLive] = useState(false);
  // Set when the server says live delivery can never work here, as opposed to
  // being temporarily down. Suppresses the "reconnecting" notice, which would
  // otherwise be a lie.
  const [liveUnsupported, setLiveUnsupported] = useState(false);
  const [state, formAction] = useFormState(sendMessageAction, null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (blocked) return;

    const es = new EventSource(`/api/messages/${conversationId}/stream`);

    es.addEventListener('open', () => setLive(true));

    es.addEventListener('message', (e) => {
      const msg = JSON.parse((e as MessageEvent).data) as PublicMessage;
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
    });

    // The deployment cannot do live delivery at all. Stop, rather than letting
    // EventSource retry every few seconds forever.
    es.addEventListener('unsupported', () => {
      setLiveUnsupported(true);
      setLive(false);
      es.close();
    });

    es.onerror = () => setLive(false);

    return () => es.close();
  }, [conversationId, blocked]);

  // Echo our own sent message immediately; the stream may also deliver it, and
  // the id check above de-duplicates.
  useEffect(() => {
    if (state?.ok) {
      const msg = state.data;
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      formRef.current?.reset();
    }
  }, [state]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  return (
    <>
      <div className="flex-1 overflow-y-auto px-4 py-4">
        {messages.length === 0 && (
          <p className="py-10 text-center text-sm text-muted">
            Say hello to {other.displayName}.
          </p>
        )}

        <ul className="flex flex-col gap-2">
          {messages.map((m) => (
            <li key={m.id} className={`flex ${m.isMine ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-sm ${
                  m.isMine ? 'bg-ink text-bg' : 'bg-ink/10 text-ink'
                }`}
              >
                {m.mediaUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.mediaUrl} alt="" className="mb-1.5 max-h-64 rounded-xl object-cover" />
                )}
                {m.content && <p className="whitespace-pre-wrap break-words">{m.content}</p>}
                <time
                  dateTime={m.createdAt}
                  className={`mt-0.5 block text-[10px] ${m.isMine ? 'text-bg/60' : 'text-muted'}`}
                >
                  {new Date(m.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </time>
              </div>
            </li>
          ))}
        </ul>
        <div ref={bottomRef} />
      </div>

      <div
        className="border-t border-line px-4 py-3"
        style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
      >
        {blocked ? (
          <Banner kind="info">You can&rsquo;t send messages in this conversation.</Banner>
        ) : (
          <>
            <form ref={formRef} action={formAction} className="flex gap-2">
              <input type="hidden" name="conversationId" value={conversationId} />
              <Input
                name="content"
                placeholder="Message&hellip;"
                autoComplete="off"
                maxLength={4000}
                required
              />
              <SubmitButton>Send</SubmitButton>
            </form>
            {state && !state.ok && <p className="mt-1.5 text-xs text-red-500">{state.error}</p>}
            {!live && (
              <p className="mt-1.5 text-[11px] text-muted">
                {liveUnsupported
                  ? 'Live updates are off here — reload to see new messages.'
                  : 'Reconnecting — messages you send still go through.'}
              </p>
            )}
          </>
        )}
      </div>
    </>
  );
}
