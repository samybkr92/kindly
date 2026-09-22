import { ComposeForm } from './ComposeForm';

import { TopBar } from '@/components/TopBar';

export const metadata = { title: 'New post' };

export default function ComposePage() {
  return (
    <>
      <TopBar title="New post" />
      <main className="mx-auto w-full max-w-xl px-4 pb-8 pt-4">
      <h1 className="hidden font-display text-2xl text-ink sm:block">Post something</h1>
      <p className="mt-1 text-sm text-muted">
        A photo or a short video. Add a song if it belongs with it.
      </p>
      <div className="mt-6">
        <ComposeForm />
      </div>
      </main>
    </>
  );
}
