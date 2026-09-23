import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { getSessionUserId } from '@/lib/auth/session';
import { getConversation, listMessages, markConversationRead } from '@/lib/db/repositories/messages';
import { toObjectId } from '@/lib/db/dto';
import { Avatar } from '@/components/ui/primitives';
import { BackIcon } from '@/components/ui/icons';
import { Thread } from './Thread';

export const dynamic = 'force-dynamic';

export default async function ConversationPage({
  params,
}: {
  params: { conversationId: string };
}) {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');

  const convId = toObjectId(params.conversationId);
  if (!convId) notFound();

  // getConversation asserts participation before reading anything, and a
  // non-participant gets a 404 exactly like a thread that does not exist —
  // confirming a thread exists would itself be a leak.
  let meta;
  try {
    meta = await getConversation(convId, userId);
  } catch {
    notFound();
  }
  if (!meta) notFound();

  const [messages] = await Promise.all([
    listMessages(convId, userId),
    markConversationRead(convId, userId),
  ]);

  return (
    <main className="k-enter fixed inset-0 z-30 mx-auto flex w-full max-w-xl flex-col bg-bg sm:left-[92px]">
      <header
        className="k-bar flex items-center gap-3 border-b border-line px-4 pb-3"
        style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
      >
        <Link
          href="/messages"
          className="k-dock flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink
                     transition-transform active:scale-90"
          aria-label="Back to messages"
        >
          <BackIcon size={20} />
        </Link>
        <Link href={`/u/${meta.other.username}`} className="flex min-w-0 items-center gap-2.5">
          <Avatar src={meta.other.avatarUrl} name={meta.other.displayName} size={34} />
          <div className="min-w-0">
            <p className="truncate text-[15px] font-bold text-ink">{meta.other.displayName}</p>
            <p className="truncate text-xs text-muted">@{meta.other.username}</p>
          </div>
        </Link>
      </header>

      <Thread
        conversationId={params.conversationId}
        initial={messages}
        other={meta.other}
        blocked={meta.blocked}
      />
    </main>
  );
}
