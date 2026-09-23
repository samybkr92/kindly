import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSessionUserId } from '@/lib/auth/session';
import { listConversations } from '@/lib/db/repositories/messages';
import { Avatar, Card, Empty } from '@/components/ui/primitives';
import { TopBar } from '@/components/TopBar';

export const metadata = { title: 'Messages' };
export const dynamic = 'force-dynamic';

export default async function MessagesPage() {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');

  const conversations = await listConversations(userId);

  return (
    <>
      <TopBar title="Inbox" />
      <main className="k-enter mx-auto w-full max-w-xl px-4 pb-8 pt-1">

      {conversations.length === 0 ? (
        <Empty
          title="No messages yet"
          body="Open someone's profile and tap Message to start a conversation."
        />
      ) : (
        <Card className="mt-2 divide-y divide-line overflow-hidden !rounded-[26px]">
          {conversations.map((c) => (
            <Link
              key={c.id}
              href={`/messages/${c.id}`}
              className="flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-ink/5"
            >
              <Avatar src={c.other.avatarUrl} name={c.other.displayName} size={52} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="truncate text-[15px] font-bold text-ink">{c.other.displayName}</p>
                  <time className="shrink-0 text-[11px] text-muted" dateTime={c.lastMessageAt}>
                    {new Date(c.lastMessageAt).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </time>
                </div>
                <p className={`mt-0.5 truncate text-[13px] ${c.unreadCount > 0 ? 'font-semibold text-ink' : 'text-muted'}`}>
                  {c.preview ?? 'No messages yet'}
                </p>
              </div>
              {c.unreadCount > 0 && (
                <span className="min-w-[20px] rounded-full bg-accent px-1.5 text-center text-[11px] leading-5 text-bg">
                  {c.unreadCount > 99 ? '99+' : c.unreadCount}
                </span>
              )}
            </Link>
          ))}
        </Card>
      )}
      </main>
    </>
  );
}
