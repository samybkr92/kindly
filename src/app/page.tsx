import Link from 'next/link';
import { KindlyMark, KindlyTile } from '@/components/Logo';
import { Button } from '@/components/ui/primitives';

const PRESETS = ['minimal', 'warm', 'dark', 'pastel', 'retro'] as const;

const PROMISES = [
  {
    title: 'Chronological, and it ends',
    body: 'Posts from people you follow, newest first, never ranked. One page at a time, and when you reach the bottom it tells you to go and do something else.',
  },
  {
    title: 'A profile, not a resume',
    body: 'A grid of what you make and a timeline of things that actually mattered — the year you learned to throw pots, not your last promotion.',
  },
  {
    title: 'Counts you can see',
    body: 'Likes and reposts are public. No hidden score, no guessing where you stand — the number is just the number.',
  },
] as const;

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-14 px-6 py-14">
      <header className="flex items-center justify-between">
        <span className="flex items-center gap-2.5">
          <KindlyTile size={40} />
          <span className="font-display text-2xl font-medium tracking-tight text-ink">kindly</span>
        </span>
        <Link href="/login" className="text-sm text-muted underline hover:text-ink">
          Sign in
        </Link>
      </header>

      <section className="flex flex-col gap-5">
        <h1 className="max-w-lg font-display text-4xl leading-[1.1] text-ink sm:text-5xl">
          A profile for who you actually are.
        </h1>
        <p className="max-w-md font-body text-lg leading-relaxed text-muted">
          Your hobbies, your art, your style, your outlook. Not your job title. Not a feed that
          wants your evening.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/signup">
            <Button>Make your profile</Button>
          </Link>
          <Link href="/explore">
            <Button variant="ghost">Look around first</Button>
          </Link>
        </div>
      </section>

      <section className="flex flex-col gap-6">
        {PROMISES.map((p) => (
          <div key={p.title} className="flex gap-3.5">
            <KindlyMark size={20} className="mt-1 shrink-0 text-accent" />
            <div>
              <h2 className="font-display text-base text-ink">{p.title}</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">{p.body}</p>
            </div>
          </div>
        ))}
      </section>

      {/* Each card renders in its own theme — this is how a profile will look
          inside someone else's feed. */}
      <section className="flex flex-col gap-3">
        <h2 className="font-display text-xs uppercase tracking-widest text-muted">
          Five ways to look like yourself
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {PRESETS.map((preset) => (
            <div
              key={preset}
              data-theme={preset}
              className="k-card flex flex-col gap-2 bg-surface p-4 text-ink"
            >
              <KindlyMark size={22} />
              <span className="font-display text-sm capitalize">{preset}</span>
              <span className="font-body text-xs text-muted">Aa — the quick brown fox</span>
            </div>
          ))}
        </div>
      </section>

      <footer className="mt-auto flex gap-4 pt-6 text-xs text-muted">
        <Link href="/privacy" className="underline">
          Privacy
        </Link>
        <span>Installable — add it to your home screen.</span>
      </footer>
    </main>
  );
}
