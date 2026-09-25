import { redirect } from 'next/navigation';
import { getSessionUserId } from '@/lib/auth/session';
import { getProfileDoc } from '@/lib/db/repositories/profiles';
import { PAGE_COLUMN, TopBar } from '@/components/TopBar';
import { SecurityForm } from './SecurityForm';

export const metadata = { title: 'Password & Security' };
export const dynamic = 'force-dynamic';

export default async function SecurityPage() {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');

  const profile = await getProfileDoc(userId, userId);
  if (!profile) redirect('/login');

  return (
    <>
      <TopBar title="Password & Security" back="/settings" />
      <main className={`k-enter ${PAGE_COLUMN} pb-12 pt-1`}>
        <SecurityForm emailVerified={Boolean(profile.updatedAt)} />
      </main>
    </>
  );
}
