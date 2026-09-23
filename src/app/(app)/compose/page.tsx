import { ComposeForm } from './ComposeForm';

import { TopBar } from '@/components/TopBar';

export const metadata = { title: 'New post' };

export default function ComposePage() {
  return (
    <>
      <TopBar title="New post" />
      <main className="k-enter mx-auto w-full max-w-xl px-4 pb-10 pt-4 sm:pt-8">
      <h1 className="hidden font-display text-[26px] text-ink sm:block">New post</h1>
      <p className="mt-1 text-sm text-muted">
        Up to 10 photos or videos. Add a song if it belongs with it.
      </p>
      <div className="mt-6">
        <ComposeForm />
      </div>
      </main>
    </>
  );
}
