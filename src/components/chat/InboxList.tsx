'use client';

import Link from 'next/link';
import { useSelectedLayoutSegment } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ProfileMini, PublicConversation } from '@/lib/db/dto';
import { timeAgo } from '@/lib/format';
import { Avatar } from '@/components/ui/primitives';
import { SearchIcon } from '@/components/ui/icons';
import { NotesRail, type NoteItem } from './NotesRail';

/**
 * The inbox. On phones it is the Messages page; from md up it stays on the
 * left as a pane beside the open thread. It keeps itself current: a small
 * stream says "one of your threads changed" and the list refetches.
 */
export function InboxList({
  initial,
  me,
  notes,
}: {
  initial: PublicConversation[];
  me: ProfileMini;
  notes: NoteItem[];
}) {
  const activeId = useSelectedLayoutSegment();
  const [list, setList] = useState(initial);
  const [q, setQ] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    let opened = false;
    const refetch = () => {
      clearTimeout(timer.current);
      timer.current = setTimeout(async () => {
        const res = await fetch('/api/inbox', { cache: 'no-store' }).catch(() => null);
        if (!res?.ok) return;
        const body = (await res.json()) as { conversations: PublicConversation[] };
        setList(body.conversations);
      }, 500);
    };

    const es = new EventSource('/api/inbox/stream');
    es.addEventListener('changed', refetch);
    // A reconnect may have missed changes; catch up.
    es.addEventListener('open', () => {
      if (opened) refetch();
      opened = true;
    });
    es.addEventListener('unsupported', () => es.close());
    return () => {
      clearTimeout(timer.current);
      es.close();
    };
  }, []);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return list;
    return list.filter(
      (c) => c.other.displayName.toLowerCase().includes(needle) || c.other.username.toLowerCase().includes(needle)
    );
  }, [list, q]);

  return (
    <div className={`${activeId ? 'hidden md:flex' : 'flex'} min-h-0 w-full flex-col md:h-full`}>
      <header
        className="k-bar sticky top-0 z-20 px-4 pb-3 sm:px-6 md:px-4"
        style={{ paddingTop: 'calc(env(safe-area-inset-top) + 1rem)' }}
      >
        <div className="mx-auto w-full max-w-xl md:max-w-none">
          <h1 className="text-[30px] font-extrabold leading-none tracking-[-0.04em] text-ink sm:text-[34px] md:text-[26px]">
            Inbox
          </h1>
          {list.length > 3 && (
            <label className="relative mt-3 block">
              <SearchIcon size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search"
                aria-label="Search conversations"
                className="w-full rounded-full bg-ink/[0.06] py-2 pl-10 pr-4 text-[16px] text-ink placeholder:text-muted focus:outline-none"
              />
            </label>
          )}
        </div>
      </header>

      <div className="min-h-0 flex-1 md:overflow-y-auto md:overscroll-contain">
        <div className="mx-auto w-full max-w-xl px-2 pb-8 pt-1 sm:px-4 md:max-w-none md:px-2">
          <NotesRail me={me} initial={notes} />
          {list.length === 0 ? (
            <div className="flex flex-col items-center gap-1.5 px-6 py-16 text-center">
              <p className="text-base font-bold text-ink">No messages yet</p>
              <p className="max-w-xs text-sm text-muted">
                Open someone&rsquo;s profile and tap Message to start a conversation.
              </p>
            </div>
          ) : shown.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-muted">No one called &ldquo;{q}&rdquo;.</p>
          ) : (
            <ul className="flex flex-col">
              {shown.map((c) => {
                const active = c.id === activeId;
                // The open thread is being read right now.
                const unread = active ? 0 : c.unreadCount;
                return (
                  <li key={c.id}>
                    <Link
                      href={`/messages/${c.id}`}
                      aria-current={active ? 'page' : undefined}
                      className={`flex items-center gap-3.5 rounded-[20px] px-3 py-3 transition-colors ${
                        active ? 'bg-ink/[0.08]' : 'hover:bg-ink/[0.04] active:bg-ink/[0.06]'
                      }`}
                    >
                      <Avatar src={c.other.avatarUrl} name={c.other.displayName} size={54} />
                      <div className="min-w-0 flex-1">
                        <p className={`truncate text-[15px] text-ink ${unread ? 'font-extrabold' : 'font-semibold'}`}>
                          {c.other.displayName}
                        </p>
                        <p className={`mt-0.5 flex min-w-0 gap-1 text-[13px] ${unread ? 'font-semibold text-ink' : 'text-muted'}`}>
                          <span className="truncate">{c.preview ?? 'Say hello'}</span>
                          <span aria-hidden className="shrink-0">·</span>
                          <time dateTime={c.lastMessageAt} suppressHydrationWarning className="shrink-0">
                            {timeAgo(c.lastMessageAt)}
                          </time>
                        </p>
                      </div>
                      {unread > 0 && (
                        <span
                          aria-label={`${unread} unread`}
                          className="h-2.5 w-2.5 shrink-0 rounded-full bg-accent"
                        />
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
