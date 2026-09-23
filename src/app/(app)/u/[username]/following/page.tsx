import { PeopleListPage } from '@/components/PeopleListPage';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Following' };

export default function FollowingPage({ params }: { params: { username: string } }) {
  return <PeopleListPage username={params.username} which="following" />;
}
