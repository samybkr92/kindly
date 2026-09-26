import { notFound, redirect } from 'next/navigation';
import { getSessionUserId } from '@/lib/auth/session';
import { getConversation, listMessages, markConversationRead } from '@/lib/db/repositories/messages';
import { toObjectId } from '@/lib/db/dto';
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
    <Thread
      key={params.conversationId}
      conversationId={params.conversationId}
      initial={messages}
      other={meta.other}
      blocked={meta.blocked}
      vibe={meta.vibe}
      isRequest={meta.isRequest}
    />
  );
}
