'use client';

import Link from 'next/link';
import { useRouter, useSelectedLayoutSegment } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ProfileMini, PublicConversation } from '@/lib/db/dto';
import { timeAgo } from '@/lib/format';
import { Avatar } from '@/components/ui/primitives';
import { SearchIcon, MessageIcon } from '@/components/ui/icons';
import { PAGE_COLUMN, TopBar } from '@/components/TopBar';
import { NotesRail, type NoteItem } from './NotesRail';
import { useT } from '@/lib/i18n/client';
import { startConversationAction } from '@/app/actions/messages';

type InboxTab = 'primary' | 'requests';

export function InboxList({
  initial,
  me,
  notes,
}: {
  initial: PublicConversation[];
  me: ProfileMini;
  notes: NoteItem[];
}) {
  const t = useT();
  const router = useRouter();
  const activeId = useSelectedLayoutSegment();
  const [list, setList] = useState(initial);
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<InboxTab>('primary');
  const [userResults, setUserResults] = useState<ProfileMini[]>([]);
  const [searching, setSearching] = useState(false);
  const [startingChat, setStartingChat] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const searchTimer = useRef<ReturnType<typeof setTimeout>>();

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

  // Search users across the app when query changes
  useEffect(() => {
    const needle = q.trim();
    if (!needle) {
      setUserResults([]);
      setSearching(false);
      return;
    }

    setSearching(true);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(async () => {
      const res = await fetch(`/api/inbox/search?q=${encodeURIComponent(needle)}`).catch(() => null);
      setSearching(false);
      if (res?.ok) {
        const body = (await res.json()) as { users: ProfileMini[] };
        setUserResults(body.users);
      }
    }, 250);

    return () => clearTimeout(searchTimer.current);
  }, [q]);

  const requestsCount = useMemo(
    () => list.filter((c) => c.isRequest).length,
    [list]
  );

  const filteredConversations = useMemo(() => {
    const subset = list.filter((c) => (tab === 'requests' ? Boolean(c.isRequest) : !c.isRequest));
    const needle = q.trim().toLowerCase();
    if (!needle) return subset;
    return subset.filter(
      (c) =>
        c.other.displayName.toLowerCase().includes(needle) ||
        c.other.username.toLowerCase().includes(needle)
    );
  }, [list, q, tab]);

  async function handleStartChat(user: ProfileMini) {
    // Check if conversation already exists
    const existing = list.find((c) => c.other.id === user.id);
    if (existing) {
      setQ('');
      router.push(`/messages/${existing.id}`);
      return;
    }
    setStartingChat(user.id);
    const res = await startConversationAction(user.id).catch(() => null);
    setStartingChat(null);
    if (res?.ok) {
      setQ('');
      router.push(`/messages/${res.data.conversationId}`);
    }
  }

  return (
    <div className={`${activeId ? 'hidden md:flex' : 'flex'} min-h-0 w-full flex-col md:h-full`}>
      <TopBar title={t('nav.inbox')}>
        {/* Search bar — always accessible at the top */}
        <label className="relative mt-3 block">
          <SearchIcon size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search messages or people…"
            aria-label="Search conversations or users"
            className="w-full rounded-full bg-ink/[0.06] py-2 pl-10 pr-4 text-[15px] text-ink placeholder:text-muted focus:outline-none focus:ring-1 focus:ring-ink/20"
          />
        </label>

        {/* Primary / Requests Tabs */}
        {!q && (
          <div className="mt-3.5 flex border-b border-line/60 font-semibold">
            <button
              type="button"
              onClick={() => setTab('primary')}
              className={`flex-1 py-2 text-center text-[14px] transition-colors relative ${
                tab === 'primary' ? 'text-ink font-bold' : 'text-muted hover:text-ink'
              }`}
            >
              Primary
              {tab === 'primary' && (
                <span className="absolute bottom-0 inset-x-4 h-[2px] rounded-full bg-ink" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setTab('requests')}
              className={`flex-1 py-2 text-center text-[14px] transition-colors relative flex items-center justify-center gap-1.5 ${
                tab === 'requests' ? 'text-ink font-bold' : 'text-muted hover:text-ink'
              }`}
            >
              Requests
              {requestsCount > 0 && (
                <span className="rounded-full bg-red-500 px-1.5 py-0.5 text-[11px] font-bold text-white leading-none">
                  {requestsCount}
                </span>
              )}
              {tab === 'requests' && (
                <span className="absolute bottom-0 inset-x-4 h-[2px] rounded-full bg-ink" />
              )}
            </button>
          </div>
        )}
      </TopBar>

      <div className="min-h-0 flex-1 md:overflow-y-auto md:overscroll-contain">
        <div className={`${PAGE_COLUMN} pb-8 pt-1 md:max-w-none`}>
          {!q && tab === 'primary' && <NotesRail me={me} initial={notes} />}

          {/* Search mode: display user search results */}
          {q ? (
            <div className="flex flex-col gap-4">
              {/* Existing matching conversations */}
              {filteredConversations.length > 0 && (
                <div>
                  <h3 className="mb-2 text-[12px] font-bold uppercase tracking-wider text-muted">Conversations</h3>
                  <ul className="-mx-3 flex flex-col">
                    {filteredConversations.map((c) => (
                      <li key={c.id}>
                        <Link
                          href={`/messages/${c.id}`}
                          onClick={() => setQ('')}
                          className="flex items-center gap-3.5 rounded-[20px] px-3 py-3 transition-colors hover:bg-ink/[0.04]"
                        >
                          <Avatar src={c.other.avatarUrl} name={c.other.displayName} size={48} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[15px] font-semibold text-ink">{c.other.displayName}</p>
                            <p className="truncate text-[13px] text-muted">@{c.other.username}</p>
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Matching users on Kindly */}
              <div>
                <h3 className="mb-2 text-[12px] font-bold uppercase tracking-wider text-muted">People on Kindly</h3>
                {searching ? (
                  <p className="px-1 py-4 text-sm text-muted">Searching…</p>
                ) : userResults.length === 0 ? (
                  <p className="px-1 py-4 text-sm text-muted">No people matching &ldquo;{q}&rdquo;</p>
                ) : (
                  <ul className="-mx-3 flex flex-col">
                    {userResults.map((u) => (
                      <li key={u.id} className="flex items-center gap-3 rounded-[20px] px-3 py-2.5 hover:bg-ink/[0.04]">
                        <Avatar src={u.avatarUrl} name={u.displayName} size={44} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[14.5px] font-semibold text-ink">{u.displayName}</p>
                          <p className="truncate text-[12.5px] text-muted">@{u.username}</p>
                        </div>
                        <button
                          type="button"
                          disabled={startingChat === u.id}
                          onClick={() => handleStartChat(u)}
                          className="flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-1.5 text-[13px] font-semibold text-bg transition active:scale-95 disabled:opacity-50"
                        >
                          <MessageIcon size={14} />
                          {startingChat === u.id ? 'Opening…' : 'Chat'}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : filteredConversations.length === 0 ? (
            <div className="flex flex-col items-center gap-1.5 px-6 py-16 text-center">
              <p className="text-base font-bold text-ink">
                {tab === 'requests' ? 'No message requests' : 'No messages yet'}
              </p>
              <p className="max-w-xs text-sm text-muted">
                {tab === 'requests'
                  ? 'Message requests from people you don’t follow will appear here.'
                  : 'Search for someone above or visit a profile to start chatting.'}
              </p>
            </div>
          ) : (
            <ul className="-mx-3 flex flex-col">
              {filteredConversations.map((c) => {
                const active = c.id === activeId;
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
