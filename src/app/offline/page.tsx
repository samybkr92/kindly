import { KindlyGlyph } from '@/components/Logo';

export const metadata = { title: 'Offline' };

/**
 * Shown by the service worker when a navigation fails with no connection.
 * Must stay fully static — it is precached, so it cannot depend on a session
 * or on anything from the database.
 */
export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-5 px-6 text-center">
      <KindlyGlyph size={46} className="text-ink" />
      <div>
        <h1 className="font-display text-xl text-ink">You&rsquo;re offline</h1>
        <p className="mt-1.5 text-sm text-muted">
          kindly needs a connection to load posts and messages. It&rsquo;ll pick up where you left
          off once you&rsquo;re back.
        </p>
      </div>
      <p className="text-xs text-muted">Not the worst place to be, honestly.</p>
    </main>
  );
}
