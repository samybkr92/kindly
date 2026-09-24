import { redirect } from 'next/navigation';
import { getSessionUserId } from '@/lib/auth/session';
import { listConversations } from '@/lib/db/repositories/messages';
import { InboxList } from '@/components/chat/InboxList';

export const dynamic = 'force-dynamic';

/**
 * Messages, at every width.
 *
 * Phones: the inbox is the page, and a thread opens over it full-screen.
 * From md up: two panes, Instagram-desktop style — the inbox stays on the
 * left and the open thread (or a prompt to pick one) fills the right. Both
 * panes are pinned to the viewport and scroll on their own, so neither the
 * page nor its background ever moves under the conversation.
 */
export default async function MessagesLayout({ children }: { children: React.ReactNode }) {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');

  const conversations = await listConversations(userId);

  return (
    <div className="md:fixed md:inset-y-0 md:left-[92px] md:right-0 md:flex">
      <aside className="md:flex md:h-full md:w-[320px] md:shrink-0 md:border-r md:border-line lg:w-[380px]">
        <InboxList initial={conversations} />
      </aside>
      <div className="md:relative md:h-full md:min-w-0 md:flex-1">{children}</div>
    </div>
  );
}
