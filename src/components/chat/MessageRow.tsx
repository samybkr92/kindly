'use client';

import { useRef } from 'react';
import type { ProfileMini, PublicMessage } from '@/lib/db/dto';
import type { Vibe } from '@/lib/chat/vibes';
import { RichText } from '@/components/RichText';
import { Avatar } from '@/components/ui/primitives';
import { HeartIcon, MoreIcon, PhoneIcon, PlayIcon, VideoIcon } from '@/components/ui/icons';
import { sized } from '@/lib/media/src';

/** A message as the thread holds it: the server's, or one still on its way. */
export type ChatItem = PublicMessage & { pending?: boolean; failed?: boolean };

export function clockTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/** "Today 14:02", "Yesterday 14:02", "Mon 14:02", "12 Mar 2026, 14:02". */
export function stamp(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((day(now) - day(d)) / 86_400_000);
  const t = clockTime(iso);
  if (days === 0) return `Today ${t}`;
  if (days === 1) return `Yesterday ${t}`;
  if (days < 7) return `${d.toLocaleDateString([], { weekday: 'short' })} ${t}`;
  return `${d.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })}, ${t}`;
}

const EMOJI_ONLY = /^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|‍|️|\s)+$/u;
function bigEmoji(text: string | null) {
  if (!text || !EMOJI_ONLY.test(text)) return false;
  return (text.match(/\p{Extended_Pictographic}/gu)?.length ?? 0) <= 3;
}

function chipBg(v: Vibe) {
  return v.tone === 'auto' ? 'rgb(var(--k-raised))' : v.tone === 'dark' ? '#1f1f22' : '#ffffff';
}

/** A call or vibe line: centred, not a bubble. */
export function LineRow({
  m, vibe, other, time, onCall,
}: {
  m: ChatItem;
  vibe: Vibe;
  other: ProfileMini;
  /** Formatted by the caller once mounted (the viewer's clock, not the server's). */
  time: string;
  onCall: (media: 'audio' | 'video') => void;
}) {
  if (m.call) {
    const call = m.call;
    const missed = call.status !== 'ended';
    const video = call.media === 'video';
    return (
      <li className="flex justify-center py-2">
        <div
          className="flex items-center gap-3 rounded-[22px] p-2"
          style={{ background: vibe.theirs, color: vibe.theirsText, backdropFilter: vibe.frosted ? 'blur(14px)' : undefined }}
        >
          <span
            className="flex h-9 w-9 items-center justify-center rounded-full"
            style={{ background: missed ? '#ff3b30' : 'rgba(128,128,128,0.22)', color: missed ? '#fff' : undefined }}
          >
            {video ? <VideoIcon size={18} /> : <PhoneIcon size={18} filled={missed} />}
          </span>
          <div className="pr-1">
            <p className="text-[13.5px] font-semibold leading-tight">{m.content}</p>
            <p className="min-h-[13px] text-[11px] leading-tight" style={{ color: vibe.meta }}>{time}</p>
          </div>
          <button
            type="button"
            onClick={() => onCall(call.media)}
            className="rounded-full px-3.5 py-2 text-[12.5px] font-bold transition active:scale-95"
            style={{ background: vibe.mine, color: vibe.mineText }}
          >
            {missed ? 'Call back' : 'Call again'}
          </button>
        </div>
      </li>
    );
  }
  return (
    <li className="px-6 py-2 text-center text-[12px] font-medium" style={{ color: vibe.meta }}>
      {m.isMine ? 'You' : other.displayName} {m.content}
    </li>
  );
}

export function MessageRow({
  m, vibe, other, first, last, status, onHeart, onMenu, onOpenMedia, onRetry,
}: {
  m: ChatItem;
  vibe: Vibe;
  other: ProfileMini;
  /** Position inside a run of messages from the same person. */
  first: boolean;
  last: boolean;
  /** Shown under your latest message: Seen, Sent, Sending… */
  status: string | null;
  onHeart: (m: ChatItem) => void;
  onMenu: (m: ChatItem) => void;
  onOpenMedia: (m: ChatItem) => void;
  onRetry: (m: ChatItem) => void;
}) {
  const lastTap = useRef(0);
  const tapTimer = useRef<ReturnType<typeof setTimeout>>();
  const press = useRef<{ x: number; y: number; t: ReturnType<typeof setTimeout> } | null>(null);
  const mine = m.isMine;
  const big = !m.mediaUrl && bigEmoji(m.content);

  // Instagram's shape: round, with the corners on your side tightened where
  // messages run together.
  const R = 22;
  const r = 6;
  const radius = mine
    ? `${R}px ${first ? R : r}px ${last ? R : r}px ${R}px`
    : `${first ? R : r}px ${R}px ${R}px ${last ? R : r}px`;

  // Double tap hearts; a single tap on media opens it (after waiting to be
  // sure it was not the first half of a double tap); a long press opens the
  // message's menu.
  function onPointerUp() {
    if (press.current) {
      clearTimeout(press.current.t);
      press.current = null;
    }
    const now = Date.now();
    if (now - lastTap.current < 300) {
      clearTimeout(tapTimer.current);
      lastTap.current = 0;
      if (!m.pending && !m.failed) onHeart(m);
      return;
    }
    lastTap.current = now;
    if (m.mediaUrl) tapTimer.current = setTimeout(() => onOpenMedia(m), 280);
  }

  function onPointerDown(e: React.PointerEvent) {
    if (e.button !== 0) return;
    const t = setTimeout(() => {
      press.current = null;
      lastTap.current = 0;
      clearTimeout(tapTimer.current);
      navigator.vibrate?.(8);
      onMenu(m);
    }, 450);
    press.current = { x: e.clientX, y: e.clientY, t };
  }

  function onPointerMove(e: React.PointerEvent) {
    const p = press.current;
    if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 8) {
      clearTimeout(p.t);
      press.current = null;
    }
  }

  const bubbleStyle: React.CSSProperties = {
    borderRadius: radius,
    background: mine ? vibe.mine : vibe.theirs,
    color: mine ? vibe.mineText : vibe.theirsText,
    backdropFilter: !mine && vibe.frosted ? 'blur(14px)' : undefined,
    WebkitBackdropFilter: !mine && vibe.frosted ? 'blur(14px)' : undefined,
  };

  return (
    <>
      <li
        className={`group flex items-end gap-2 ${mine ? 'justify-end' : 'justify-start'} ${
          first ? 'mt-3' : 'mt-[3px]'
        } ${m.hearts > 0 ? 'mb-3' : ''}`}
      >
        {!mine && (
          <span className="w-7 shrink-0">
            {last && <Avatar src={other.avatarUrl} name={other.displayName} size={28} />}
          </span>
        )}

        {mine && !m.pending && !m.failed && <MenuButton onClick={() => onMenu(m)} color={vibe.meta} />}

        <div
          className={`relative min-w-0 max-w-[76%] touch-manipulation sm:max-w-[62%] [-webkit-touch-callout:none] [@media(pointer:coarse)]:select-none ${
            m.pending ? 'opacity-60' : ''
          }`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            if (press.current) clearTimeout(press.current.t);
            press.current = null;
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            onMenu(m);
          }}
        >
          {m.story && (
            <div className={`mb-1 flex flex-col gap-1 ${mine ? 'items-end' : 'items-start'}`}>
              <span className="text-[11.5px] font-medium" style={{ color: vibe.meta }}>
                {mine ? 'You replied to their story' : 'Replied to your story'}
              </span>
              <div className="h-[168px] w-[96px] overflow-hidden rounded-2xl bg-black/20 opacity-90">
                {m.story.mediaType === 'video' ? (
                  <video src={`${m.story.mediaUrl}#t=0.1`} preload="metadata" muted playsInline className="h-full w-full object-cover" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={sized(m.story.mediaUrl, 96)} alt="" loading="lazy" draggable={false} className="h-full w-full object-cover" />
                )}
              </div>
            </div>
          )}

          {m.mediaUrl && (
            <div
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenMedia(m);
                }
              }}
              aria-label={m.mediaType === 'video' ? 'Play video' : 'Open photo'}
              className={`relative w-[232px] max-w-full cursor-pointer overflow-hidden bg-black/10 sm:w-[270px] ${mine ? 'ml-auto' : ''}`}
              style={{ borderRadius: radius }}
            >
              {m.mediaType === 'video' ? (
                <>
                  <video
                    src={`${m.mediaUrl}#t=0.1`}
                    preload="metadata"
                    playsInline
                    muted
                    className="block max-h-[360px] min-h-[140px] w-full bg-black object-cover"
                  />
                  <span className="absolute inset-0 flex items-center justify-center">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur">
                      <PlayIcon size={22} />
                    </span>
                  </span>
                </>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={sized(m.mediaUrl, 270)}
                  alt=""
                  draggable={false}
                  loading="lazy"
                  className="block max-h-[360px] min-h-[100px] w-full object-cover"
                />
              )}
            </div>
          )}

          {m.content && big && (
            <p className={`text-[42px] leading-[1.1] ${mine ? 'text-right' : ''}`}>{m.content}</p>
          )}
          {m.content && !big && (
            <div
              className={`w-fit max-w-full px-3.5 py-2 text-[15px] leading-[1.35] ${m.mediaUrl ? 'mt-[3px]' : ''} ${
                mine ? 'ml-auto' : ''
              }`}
              style={bubbleStyle}
            >
              <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                <RichText text={m.content} tone={vibe.id === 'default' && !mine ? 'accent' : 'inherit'} />
              </p>
            </div>
          )}

          {m.hearts > 0 && (
            <span
              className={`absolute -bottom-3 ${mine ? 'right-2' : 'left-2'} flex items-center gap-0.5 rounded-full px-1.5 py-[3px] text-[#ff3040] shadow-[0_1px_4px_rgba(0,0,0,0.18)]`}
              style={{ background: chipBg(vibe) }}
            >
              <HeartIcon size={13} filled />
              {m.hearts > 1 && (
                <span className="text-[11px] font-bold" style={{ color: vibe.tone === 'dark' ? '#fff' : 'rgb(var(--k-ink))' }}>
                  2
                </span>
              )}
            </span>
          )}
        </div>

        {!mine && !m.pending && <MenuButton onClick={() => onMenu(m)} color={vibe.meta} />}
      </li>

      {m.failed ? (
        <li className="flex justify-end pr-1 pt-1">
          <button type="button" onClick={() => onRetry(m)} className="text-[11.5px] font-semibold text-[#ff3b30]">
            Not sent · Tap to retry
          </button>
        </li>
      ) : status ? (
        <li className="flex justify-end pr-1 pt-1 text-[11.5px] font-medium" style={{ color: vibe.meta }}>
          {status}
        </li>
      ) : null}
    </>
  );
}

/** Pointer devices only: hover a message to reveal its menu. */
function MenuButton({ onClick, color }: { onClick: () => void; color: string }) {
  return (
    <button
      type="button"
      aria-label="Message options"
      onClick={onClick}
      className="hidden h-8 w-8 shrink-0 items-center justify-center self-center rounded-full opacity-0 transition-opacity focus:opacity-100 group-hover:opacity-100 [@media(hover:hover)]:flex"
      style={{ color }}
    >
      <MoreIcon size={18} />
    </button>
  );
}
