import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSessionUserId } from '@/lib/auth/session';
import {
  activitySeenAt, listActivity, markActivitySeen, type ActivityItem,
} from '@/lib/db/repositories/activity';
import { followingSet } from '@/lib/db/repositories/discover';
import { timeAgo } from '@/lib/format';
import { PAGE_COLUMN, TopBar } from '@/components/TopBar';
import { FollowButton } from '@/components/FollowButton';
import { Avatar, Empty } from '@/components/ui/primitives';
import { KindWordButtons } from './KindWordButtons';
import { sized } from '@/lib/media/src';

export const metadata = { title: 'Activity' };
export const dynamic = 'force-dynamic';

const VERB: Record<ActivityItem['kind'], string> = {
  like: 'liked your post',
  comment: 'commented:',
  repost: 'reposted your post',
  follow: 'started following you',
  kindword: 'wrote a kind word about you:',
};

function Row({ item, followsBack }: { item: ActivityItem; followsBack: boolean }) {
  return (
    <li className="flex items-center gap-3 py-3">
      <Link href={`/u/${item.actor.username}`} className="shrink-0">
        <Avatar src={item.actor.avatarUrl} name={item.actor.displayName} size={44} />
      </Link>
      <p className="min-w-0 flex-1 text-[14px] leading-snug text-ink">
        <Link href={`/u/${item.actor.username}`} className="font-bold hover:underline">
          {item.actor.displayName}
        </Link>{' '}
        {VERB[item.kind]}{' '}
        {item.text && <span className="text-ink/80">&ldquo;{item.text}&rdquo; </span>}
        <span className="whitespace-nowrap text-muted">· {timeAgo(item.at)}</span>
      </p>
      {item.kindWord ? (
        <KindWordButtons id={item.kindWord.id} status={item.kindWord.status} />
      ) : item.post ? (
        <Link href={`/p/${item.post.id}`} className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-raised">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={sized(item.post.mediaUrl, 48)} alt="" className="h-full w-full object-cover" loading="lazy" />
        </Link>
      ) : (
        item.kind === 'follow' &&
        !followsBack && <FollowButton targetId={item.actor.id} initialFollowing={false} size="sm" />
      )}
    </li>
  );
}

function Section({ title, items, following }: { title: string; items: ActivityItem[]; following: Set<string> }) {
  return (
    <section className="mt-5 first:mt-2">
      <h2 className="mb-1.5 px-1 text-[15px] font-bold text-ink">{title}</h2>
      <ul className="k-card divide-y divide-line !rounded-[24px] px-4">
        {items.map((item) => (
          <Row key={`${item.kind}-${item.id}`} item={item} followsBack={following.has(item.actor.id)} />
        ))}
      </ul>
    </section>
  );
}

/**
 * Activity: likes, comments, reposts and follows on your things. Split into
 * what's new since you last looked and what came before — then the "last
 * looked" moment moves to now, which clears the dot on the heart.
 */
export default async function ActivityPage() {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login');

  const [items, seenAt] = await Promise.all([listActivity(userId), activitySeenAt(userId)]);
  const following = await followingSet(
    userId,
    items.filter((i) => i.kind === 'follow').map((i) => i.actor.id)
  );
  await markActivitySeen(userId);

  const isNew = (i: ActivityItem) => !seenAt || new Date(i.at) > seenAt;
  const fresh = items.filter(isNew);
  const earlier = items.filter((i) => !isNew(i));

  return (
    <>
      <TopBar title="Activity" />
      <main className={`k-enter ${PAGE_COLUMN} pb-10 pt-1`}>
        {items.length === 0 ? (
          <Empty
            title="Nothing yet"
            body="When people like, comment on or repost your posts, follow you, or write you a kind word, it shows up here."
          />
        ) : (
          <>
            {fresh.length > 0 && <Section title="New" items={fresh} following={following} />}
            {earlier.length > 0 && <Section title="Earlier" items={earlier} following={following} />}
          </>
        )}
      </main>
    </>
  );
}
