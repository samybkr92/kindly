import { ComposeForm } from './ComposeForm';
import { getT } from '@/lib/i18n/server';

import { PAGE_COLUMN, TopBar } from '@/components/TopBar';

export const metadata = { title: 'New post' };

export default function ComposePage() {
  return (
    <>
      <TopBar title={getT()('title.newPost')} />
      <main className={`k-enter ${PAGE_COLUMN} pb-10 pt-1`}>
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
