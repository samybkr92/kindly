'use client';

import Link from 'next/link';
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ProfileMini, PublicMessage } from '@/lib/db/dto';
import type { VibeId } from '@/lib/validation/schemas';
import { VIBES, vibeChrome } from '@/lib/chat/vibes';
import {
  deleteConversationAction, loadOlderMessagesAction, markReadAction, sendMessageAction, setVibeAction,
  toggleMessageHeartAction, unsendMessageAction,
} from '@/app/actions/messages';
import { useCall } from '@/components/call/CallProvider';
import { Avatar } from '@/components/ui/primitives';
import { BackIcon, ChevronDownIcon, ImageIcon, PaletteIcon, PhoneIcon, VideoIcon } from '@/components/ui/icons';
import { LineRow, MessageRow, clockTime, stamp, type ChatItem } from '@/components/chat/MessageRow';
import { Composer, type ComposerHandle } from '@/components/chat/Composer';
import { MediaViewer, MessageMenu, VibePicker } from '@/components/chat/Sheets';
import { playSound } from '@/lib/client/sound';

const PAGE = 50;
const GROUP_MS = 5 * 60_000;
const STAMP_GAP_MS = 45 * 60_000;

const order = (list: ChatItem[]) =>
  [...list].sort(
    (a, b) =>
      (a.pending || a.failed ? 1 : 0) - (b.pending || b.failed ? 1 : 0) || a.createdAt.localeCompare(b.createdAt)
  );

/**
 * A conversation, Instagram-style: its own vibe (background and bubbles, the
 * same for both people), photos and videos, voice and video calls, hearts,
 * unsend, typing and "Seen".
 *
 * Everything live arrives over one SSE per thread, backed by a change stream
 * that relays new messages AND changes to them (reads, hearts, unsends), and
 * resumes where it left off after the serverless connection recycles. Items
 * are keyed by id, so a replay can never duplicate anything.
 *
 * The thread is pinned to the visible viewport and only the message list
 * scrolls — the header and the composer never move, keyboard open or not.
 */
export function Thread({
  conversationId, initial, other, blocked, vibe: initialVibe, isRequest = false,
}: {
  conversationId: string;
  initial: PublicMessage[];
  other: ProfileMini;
  blocked: boolean;
  vibe: VibeId;
  isRequest?: boolean;
}) {
  const [items, setItems] = useState<ChatItem[]>(initial);
  const [acceptedRequest, setAcceptedRequest] = useState(!isRequest);
  const [deletingRequest, setDeletingRequest] = useState(false);
  const [vibeId, setVibeId] = useState<VibeId>(initialVibe);
  const [live, setLive] = useState(true);
  const [liveUnsupported, setLiveUnsupported] = useState(false);
  const [typing, setTyping] = useState(false);
  const [menu, setMenu] = useState<ChatItem | null>(null);
  const [viewer, setViewer] = useState<ChatItem | null>(null);
  const [picking, setPicking] = useState(false);
  const [hasOlder, setHasOlder] = useState(initial.length >= PAGE);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [below, setBelow] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [mounted, setMounted] = useState(false);

  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const composer = useRef<ComposerHandle>(null);
  const atBottom = useRef(true);
  const fromBottom = useRef<number | null>(null);
  const lastId = useRef<string | undefined>(initial[initial.length - 1]?.id);
  const pendingRead = useRef(false);
  const readTimer = useRef<ReturnType<typeof setTimeout>>();
  const lastTyping = useRef(0);

  const call = useCall();
  const subscribe = call?.subscribe;
  const vibe = VIBES[vibeId] ?? VIBES.default;
  const chrome = vibeChrome(vibe);
  const vv = useVisualViewport();

  useEffect(() => setMounted(true), []);

  // ---- State helpers -------------------------------------------------------
  const upsert = useCallback((msg: PublicMessage, replaceId?: string) => {
    setItems((prev) => {
      const list = replaceId ? prev.filter((m) => m.id !== replaceId) : prev;
      const i = list.findIndex((m) => m.id === msg.id);
      if (i >= 0) {
        const next = list.slice();
        next[i] = msg;
        return next;
      }
      // A change to a message older than anything loaded (a heart on it, say)
      // is not ours to show; it loads in order if scrolled back to.
      const oldest = list.find((m) => !m.pending && !m.failed);
      if (oldest && msg.createdAt < oldest.createdAt) return list;
      return order([...list, msg]);
    });
  }, []);

  const markRead = useCallback(() => {
    clearTimeout(readTimer.current);
    readTimer.current = setTimeout(() => {
      if (document.visibilityState === 'visible') void markReadAction(conversationId);
      else pendingRead.current = true;
    }, 500);
  }, [conversationId]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && pendingRead.current) {
        pendingRead.current = false;
        void markReadAction(conversationId);
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      clearTimeout(readTimer.current);
    };
  }, [conversationId]);

  // ---- Live ---------------------------------------------------------------
  const chimed = useRef(new Set<string>());
  useEffect(() => {
    if (blocked) return;
    const es = new EventSource(`/api/messages/${conversationId}/stream`);
    // The connection recycles every few minutes and reconnects in about a
    // second; only say "reconnecting" if it is really down.
    let down: ReturnType<typeof setTimeout> | undefined;
    es.addEventListener('open', () => {
      clearTimeout(down);
      down = undefined;
      setLive(true);
    });
    es.addEventListener('message', (e) => {
      const msg = JSON.parse((e as MessageEvent).data) as PublicMessage;
      if (msg.event?.type === 'vibe') setVibeId(msg.event.vibe);
      if (!msg.isMine) setTyping(false);
      if (msg.unsent) {
        setMenu((m) => (m?.id === msg.id ? null : m));
        setViewer((m) => (m?.id === msg.id ? null : m));
      }
      upsert(msg);
      if (!msg.isMine && !msg.readAt && !msg.unsent) markRead();
      // A soft chime for a message that just arrived (not a replay after a
      // reconnect, and not a vibe change or an unsend).
      if (!msg.isMine && !msg.unsent && !msg.event && !chimed.current.has(msg.id) &&
          Date.now() - new Date(msg.createdAt).getTime() < 15_000) {
        chimed.current.add(msg.id);
        playSound('message');
      }
    });
    es.addEventListener('unsupported', () => {
      setLiveUnsupported(true);
      setLive(false);
      es.close();
    });
    es.onerror = () => {
      if (down === undefined) down = setTimeout(() => setLive(false), 4000);
    };
    return () => {
      clearTimeout(down);
      es.close();
    };
  }, [conversationId, blocked, upsert, markRead]);

  // "typing…" rides the call channel (one connection per tab, not per thread).
  useEffect(() => {
    if (!subscribe) return;
    let t: ReturnType<typeof setTimeout>;
    const off = subscribe((s) => {
      if (s.conversationId !== conversationId) return;
      setTyping(true);
      clearTimeout(t);
      t = setTimeout(() => setTyping(false), 4500);
    });
    return () => {
      off();
      clearTimeout(t);
    };
  }, [subscribe, conversationId]);

  const sendTyping = useCallback(() => {
    const now = Date.now();
    if (blocked || now - lastTyping.current < 2500) return;
    lastTyping.current = now;
    void fetch('/api/calls/signal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ conversationId, callId: `typing-${conversationId}`, kind: 'typing', media: 'audio' }),
    }).catch(() => undefined);
  }, [conversationId, blocked]);

  // ---- Scrolling ----------------------------------------------------------
  const toBottom = useCallback((smooth: boolean) => {
    const el = scroller.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
    setBelow(0);
  }, []);

  function onScroll() {
    const el = scroller.current;
    if (!el) return;
    atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 140;
    if (atBottom.current) setBelow(0);
  }

  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    // Older messages went in above: hold the reader's place.
    if (fromBottom.current !== null) {
      el.scrollTop = el.scrollHeight - fromBottom.current;
      fromBottom.current = null;
      return;
    }
    const last = items[items.length - 1];
    if (!last || last.id === lastId.current) return;
    const first = lastId.current === undefined;
    lastId.current = last.id;
    if (last.isMine || atBottom.current) toBottom(!first);
    else if (!last.unsent) setBelow((n) => n + 1);
  }, [items, toBottom]);

  useLayoutEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, []);

  // Photos loading, the typing dots, the keyboard opening: anything that
  // changes the list's size keeps you pinned to the bottom if you were there.
  useEffect(() => {
    const el = content.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      if (atBottom.current && fromBottom.current === null) {
        scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
      }
    });
    ro.observe(el);
    if (scroller.current) ro.observe(scroller.current);
    return () => ro.disconnect();
  }, []);

  const loadOlder = useCallback(async () => {
    if (loadingOlder || !hasOlder) return;
    const oldest = items.find((m) => !m.pending && !m.failed);
    if (!oldest) return;
    setLoadingOlder(true);
    const res = await loadOlderMessagesAction(conversationId, oldest.createdAt).catch(() => null);
    setLoadingOlder(false);
    if (!res?.ok) return;
    if (res.data.length < PAGE) setHasOlder(false);
    if (!res.data.length) return;
    const el = scroller.current;
    if (el) fromBottom.current = el.scrollHeight - el.scrollTop;
    setItems((prev) => order([...res.data.filter((d) => !prev.some((p) => p.id === d.id)), ...prev]));
  }, [conversationId, hasOlder, items, loadingOlder]);

  const loadOlderRef = useRef(loadOlder);
  loadOlderRef.current = loadOlder;
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) void loadOlderRef.current();
      },
      { root: scroller.current, rootMargin: '400px 0px 0px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasOlder]);

  // ---- Actions ------------------------------------------------------------
  async function sendText(text: string, retry?: ChatItem) {
    setError(null);
    const tempId = retry?.id ?? `tmp-${crypto.randomUUID()}`;
    const temp: ChatItem = {
      id: tempId, senderId: 'me', content: text, mediaUrl: null, mediaType: null, call: null, event: null,
      createdAt: new Date().toISOString(), readAt: null, isMine: true, unsent: false, hearts: 0,
      heartedByMe: false, story: null, pending: true,
    };
    setItems((prev) => order([...prev.filter((m) => m.id !== tempId), temp]));
    const fd = new FormData();
    fd.set('conversationId', conversationId);
    fd.set('content', text);
    const res = await sendMessageAction(null, fd).catch(() => null);
    if (res?.ok) {
      playSound('sent');
      upsert(res.data, tempId);
    } else {
      setItems((prev) => prev.map((m) => (m.id === tempId ? { ...m, pending: false, failed: true } : m)));
      if (res && !res.ok) setError(res.error);
    }
  }

  async function sendMedia(url: string): Promise<boolean> {
    setError(null);
    const fd = new FormData();
    fd.set('conversationId', conversationId);
    fd.set('mediaUrl', url);
    const res = await sendMessageAction(null, fd).catch(() => null);
    if (res?.ok) {
      atBottom.current = true;
      upsert(res.data);
      return true;
    }
    if (res && !res.ok) setError(res.error);
    return false;
  }

  async function heart(m: ChatItem) {
    setMenu(null);
    if (m.call || m.event || m.unsent || m.pending || m.failed || blocked) return;
    const flip = (x: ChatItem): ChatItem => ({
      ...x,
      heartedByMe: !x.heartedByMe,
      hearts: Math.max(0, x.hearts + (x.heartedByMe ? -1 : 1)),
    });
    setItems((prev) => prev.map((x) => (x.id === m.id ? flip(x) : x)));
    const res = await toggleMessageHeartAction(m.id).catch(() => null);
    if (res?.ok) upsert(res.data);
    else setItems((prev) => prev.map((x) => (x.id === m.id ? m : x)));
  }

  async function unsend(m: ChatItem) {
    setMenu(null);
    if (m.failed) {
      setItems((prev) => prev.filter((x) => x.id !== m.id));
      return;
    }
    setItems((prev) => prev.map((x) => (x.id === m.id ? { ...x, unsent: true } : x)));
    const res = await unsendMessageAction(m.id).catch(() => null);
    if (!res?.ok) {
      setItems((prev) => prev.map((x) => (x.id === m.id ? m : x)));
      setError(res && !res.ok ? res.error : 'Could not unsend that.');
    }
  }

  async function pickVibe(id: VibeId) {
    setPicking(false);
    if (id === vibeId) return;
    const before = vibeId;
    setVibeId(id);
    const res = await setVibeAction(conversationId, id).catch(() => null);
    if (res?.ok) {
      atBottom.current = true;
      upsert(res.data);
    } else {
      setVibeId(before);
      setError(res && !res.ok ? res.error : 'Could not change the vibe.');
    }
  }

  function startCall(media: 'audio' | 'video') {
    if (blocked || !call) return;
    call.start(
      conversationId,
      { username: other.username, displayName: other.displayName, avatarUrl: other.avatarUrl },
      media
    );
  }

  // ---- Rows ---------------------------------------------------------------
  const visible = items.filter((m) => !m.unsent);
  const isLine = (m?: ChatItem) => Boolean(m && (m.call || m.event));
  const joins = (a?: ChatItem, b?: ChatItem) =>
    Boolean(
      a && b && !isLine(a) && !isLine(b) && a.isMine === b.isMine &&
        Math.abs(Date.parse(b.createdAt) - Date.parse(a.createdAt)) < GROUP_MS
    );
  const gap = (a?: ChatItem, b?: ChatItem) =>
    !a || !b || Date.parse(b.createdAt) - Date.parse(a.createdAt) > STAMP_GAP_MS;

  // "Seen"/"Sent" sits under your latest message, until they reply.
  let lastMine = -1;
  for (let i = visible.length - 1; i >= 0; i--) {
    const m = visible[i];
    if (isLine(m)) continue;
    if (m.isMine) lastMine = i;
    break;
  }

  const keyboard = Boolean(vv?.keyboard);

  return (
    <main
      className="k-enter fixed inset-x-0 top-0 z-30 flex h-[100dvh] flex-col overflow-hidden sm:left-[92px] md:absolute md:inset-0 md:left-0 md:h-auto"
      style={{
        ...(vibe.id === 'default'
          ? { backgroundColor: 'rgb(var(--k-bg))', backgroundImage: 'var(--k-backdrop)' }
          : { background: vibe.bg }),
        ...(vv ? { height: vv.height, transform: `translateY(${vv.top}px)` } : {}),
      }}
      onDragOver={(e) => {
        if (blocked || !e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={(e) => {
        if (blocked) return;
        e.preventDefault();
        setDragging(false);
        if (e.dataTransfer.files.length) composer.current?.addFiles(e.dataTransfer.files);
      }}
    >
      <header
        className="relative z-10 flex shrink-0 items-center gap-1 px-2 pb-2 sm:px-3"
        style={{
          paddingTop: 'calc(env(safe-area-inset-top) + 8px)',
          background: chrome.bar,
          color: chrome.ink,
          borderBottom: `1px solid ${chrome.line}`,
          backdropFilter: 'blur(20px) saturate(1.4)',
          WebkitBackdropFilter: 'blur(20px) saturate(1.4)',
        }}
      >
        <Link
          href="/messages"
          aria-label="Back to inbox"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full md:hidden"
        >
          <BackIcon size={22} />
        </Link>
        <Link href={`/u/${other.username}`} className="flex min-w-0 flex-1 items-center gap-2.5 py-1 pl-1 pr-2 md:pl-2">
          <Avatar src={other.avatarUrl} name={other.displayName} size={38} />
          <span className="min-w-0">
            <span className="block truncate text-[15.5px] font-bold leading-tight">{other.displayName}</span>
            <span className="block truncate text-[12.5px] leading-tight" style={{ color: chrome.muted }}>
              {typing ? 'typing…' : `@${other.username}`}
            </span>
          </span>
        </Link>
        {!blocked && (
          <>
            <HeaderButton label="Voice call" onClick={() => startCall('audio')}>
              <PhoneIcon size={23} />
            </HeaderButton>
            <HeaderButton label="Video call" onClick={() => startCall('video')}>
              <VideoIcon size={25} />
            </HeaderButton>
            <HeaderButton label="Change the vibe" onClick={() => setPicking(true)}>
              <PaletteIcon size={23} />
            </HeaderButton>
          </>
        )}
      </header>

      <div className="relative min-h-0 flex-1">
        <div ref={scroller} onScroll={onScroll} className="h-full overflow-y-auto overscroll-contain">
          <div
            ref={content}
            className="mx-auto flex min-h-full w-full max-w-3xl flex-col justify-end px-3 pb-3 pt-2 sm:px-5"
          >
            {hasOlder ? (
              <div ref={sentinel} className="flex justify-center py-4" aria-hidden>
                {loadingOlder && (
                  <span
                    className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent"
                    style={{ color: chrome.muted }}
                  />
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center px-6 pb-4 pt-8 text-center" style={{ color: chrome.ink }}>
                <Avatar src={other.avatarUrl} name={other.displayName} size={88} />
                <p className="mt-3 text-xl font-extrabold tracking-[-0.02em]">{other.displayName}</p>
                <p className="text-sm" style={{ color: chrome.muted }}>@{other.username} · kindly</p>
                <Link
                  href={`/u/${other.username}`}
                  className="mt-3 rounded-full px-4 py-2 text-[13px] font-bold"
                  style={{ background: chrome.field }}
                >
                  View profile
                </Link>
              </div>
            )}

            <ul className="flex flex-col">
              {visible.map((m, i) => {
                const prev = visible[i - 1];
                const next = visible[i + 1];
                const showStamp = gap(prev, m);
                const first = showStamp || !joins(prev, m);
                const last = gap(m, next) || !joins(m, next);
                const status =
                  i === lastMine && !m.failed ? (m.pending ? 'Sending…' : m.readAt ? 'Seen' : 'Sent') : null;
                return (
                  <Fragment key={m.id}>
                    {showStamp && (
                      <li
                        className="min-h-[40px] pb-1 pt-4 text-center text-[11.5px] font-semibold"
                        style={{ color: vibe.meta }}
                      >
                        {mounted ? stamp(m.createdAt) : ''}
                      </li>
                    )}
                    {isLine(m) ? (
                      <LineRow
                        m={m}
                        vibe={vibe}
                        other={other}
                        time={mounted ? clockTime(m.createdAt) : ''}
                        onCall={startCall}
                      />
                    ) : (
                      <MessageRow
                        m={m}
                        vibe={vibe}
                        other={other}
                        first={first}
                        last={last}
                        status={status}
                        onHeart={heart}
                        onMenu={setMenu}
                        onOpenMedia={setViewer}
                        onRetry={(x) => {
                          if (x.content) void sendText(x.content, x);
                        }}
                      />
                    )}
                  </Fragment>
                );
              })}
            </ul>

            {typing && (
              <div className="mt-3 flex items-end gap-2" aria-live="polite" aria-label={`${other.displayName} is typing`}>
                <Avatar src={other.avatarUrl} name={other.displayName} size={28} />
                <div
                  className="k-typing flex items-center gap-1 rounded-[22px] px-4 py-3.5"
                  style={{ background: vibe.theirs, color: vibe.theirsText }}
                >
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            )}
          </div>
        </div>

        {below > 0 && (
          <button
            type="button"
            onClick={() => toBottom(true)}
            className="k-enter absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-bold shadow-lg"
            style={{ background: vibe.mine, color: vibe.mineText }}
          >
            {below === 1 ? 'New message' : `${below} new messages`}
            <ChevronDownIcon size={16} />
          </button>
        )}
      </div>

      <div
        className="relative z-10 shrink-0 px-2.5 pt-1.5 sm:px-4"
        style={{ paddingBottom: keyboard ? 8 : 'calc(env(safe-area-inset-bottom) + 10px)', color: chrome.ink }}
      >
        {error && (
          <p role="alert" className="mx-auto mb-1.5 max-w-3xl px-2 text-[12.5px] font-medium text-[#ff3b30]">
            {error}
          </p>
        )}
        {blocked ? (
          <p className="py-3 text-center text-sm" style={{ color: chrome.muted }}>
            You can&rsquo;t message this account.
          </p>
        ) : !acceptedRequest ? (
          <div className="mx-auto max-w-xl rounded-2xl p-4 text-center shadow-lg border border-line bg-surface/95 backdrop-blur-md">
            <p className="text-[14.5px] font-bold text-ink">Message Request</p>
            <p className="mt-1 text-[13px] text-muted">
              Do you want to allow @{other.username} to send you messages? They won&rsquo;t know you&rsquo;ve seen it until you accept.
            </p>
            <div className="mt-3 flex items-center justify-center gap-3">
              <button
                type="button"
                disabled={deletingRequest}
                onClick={async () => {
                  setDeletingRequest(true);
                  await deleteConversationAction(conversationId);
                  window.location.href = '/messages';
                }}
                className="rounded-full border border-red-500/40 px-5 py-2 text-[13.5px] font-semibold text-red-500 transition hover:bg-red-500/10 active:scale-95 disabled:opacity-50"
              >
                {deletingRequest ? 'Deleting…' : 'Delete'}
              </button>
              <button
                type="button"
                onClick={() => setAcceptedRequest(true)}
                className="rounded-full bg-ink px-6 py-2 text-[13.5px] font-semibold text-bg transition active:scale-95"
              >
                Accept
              </button>
            </div>
          </div>
        ) : (
          <Composer
            ref={composer}
            conversationId={conversationId}
            vibe={vibe}
            onSendText={(t) => void sendText(t)}
            onSendMedia={sendMedia}
            onTyping={sendTyping}
          />
        )}
        {!live && !blocked && (
          <p className="mx-auto mt-1.5 max-w-3xl px-2 text-[11px]" style={{ color: chrome.muted }}>
            {liveUnsupported
              ? 'Live updates are off here — reload to see new messages.'
              : 'Reconnecting — messages you send still go through.'}
          </p>
        )}
      </div>

      {dragging && (
        <div className="pointer-events-none absolute inset-3 z-20 flex flex-col items-center justify-center gap-2 rounded-[28px] border-2 border-dashed border-white/70 bg-black/45 text-white backdrop-blur-sm">
          <ImageIcon size={34} />
          <p className="text-[15px] font-bold">Drop to send</p>
        </div>
      )}

      {picking && <VibePicker current={vibeId} onPick={pickVibe} onClose={() => setPicking(false)} />}
      {menu && (
        <MessageMenu m={menu} onClose={() => setMenu(null)} onHeart={() => heart(menu)} onUnsend={() => unsend(menu)} />
      )}
      {viewer && <MediaViewer m={viewer} onClose={() => setViewer(null)} />}
    </main>
  );
}

function HeaderButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition hover:bg-black/5 active:scale-90"
    >
      {children}
    </button>
  );
}

/**
 * Phones only: the part of the screen actually visible above the keyboard.
 * Pinning the thread to it (rather than to the layout viewport, which the
 * keyboard does not shrink on iOS) is what stops the header and the page
 * behind from sliding around when the field is tapped.
 */
function useVisualViewport() {
  const [state, setState] = useState<{ height: number; top: number; keyboard: boolean } | null>(null);
  useEffect(() => {
    const vv = window.visualViewport;
    const narrow = window.matchMedia('(max-width: 767px)');
    if (!vv) return;
    const update = () => {
      if (!narrow.matches) {
        setState(null);
        return;
      }
      // Pinch-zoom moves the visual viewport too; leave that alone.
      if (vv.scale > 1.01) return;
      const keyboard = window.innerHeight - vv.height > 120;
      setState({ height: Math.round(vv.height), top: Math.max(0, Math.round(vv.offsetTop)), keyboard });
      if (!keyboard && window.scrollY !== 0) window.scrollTo(0, 0);
    };
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    narrow.addEventListener('change', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
      narrow.removeEventListener('change', update);
    };
  }, []);
  return state;
}
