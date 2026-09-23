import { PeopleListPage } from '@/components/PeopleListPage';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Followers' };

export default function FollowersPage({ params }: { params: { username: string } }) {
  return <PeopleListPage username={params.username} which="followers" />;
}
