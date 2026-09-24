import { MessageIcon } from '@/components/ui/icons';

export const metadata = { title: 'Messages' };

/**
 * On phones the inbox itself (in the layout) is this page. From md up the
 * inbox sits in its own pane, and this fills the other one until a thread
 * is picked.
 */
export default function MessagesPage() {
  return (
    <div className="hidden h-full flex-col items-center justify-center gap-3 px-8 text-center md:flex">
      <span className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-ink/80 text-ink">
        <MessageIcon size={36} />
      </span>
      <p className="mt-1 text-xl font-extrabold tracking-[-0.02em] text-ink">Your messages</p>
      <p className="max-w-xs text-sm text-muted">
        Pick a conversation to chat, send photos and videos, or start a voice or video call.
      </p>
    </div>
  );
}
