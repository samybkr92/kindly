import { redirect } from 'next/navigation';
import { getSessionUserId } from '@/lib/auth/session';
import { listFollowRequests } from '@/lib/db/repositories/requests';
import { followingSet } from '@/lib/db/repositories/discover';
import { getT } from '@/lib/i18n/server';
import { PAGE_COLUMN, TopBar } from '@/components/TopBar';
import { Empty } from '@/components/ui/primitives';
import { RequestList } from './RequestList';

export const metadata = { title: 'Follow requests' };
export const dynamic = 'force-dynamic';

export default async function FollowRequestsPage() {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');
  const requests = await listFollowRequests(userId);
  const youFollow = await followingSet(userId, requests.map((r) => r.from.id));
  const t = getT();

  return (
    <>
      <TopBar title={t('title.requests')} back="/activity" />
      <main className={`k-enter ${PAGE_COLUMN} pb-12 pt-1`}>
        {requests.length === 0 ? (
          <Empty title={t('requests.emptyTitle')} body={t('requests.emptyBody')} />
        ) : (
          <RequestList initial={requests} youFollow={[...youFollow]} />
        )}
      </main>
    </>
  );
}
