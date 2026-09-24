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
import { countFollowRequests, listFollowRequests } from '@/lib/db/repositories/requests';
import { getT } from '@/lib/i18n/server';
import type { MessageKey, T } from '@/lib/i18n';
import { ChevronRightIcon } from '@/components/ui/icons-more';
import { FeedAside } from '@/components/FeedAside';

export const metadata = { title: 'Activity' };
export const dynamic = 'force-dynamic';

const VERB: Record<ActivityItem['kind'], MessageKey> = {
  like: 'activity.like',
  comment: 'activity.comment',
  repost: 'activity.repost',
  follow: 'activity.follow',
  kindword: 'activity.kindword',
};

function Row({ item, followsBack, t }: { item: ActivityItem; followsBack: boolean; t: T }) {
  return (
    <li className="flex items-center gap-3 py-3">
      <Link href={`/u/${item.actor.username}`} className="shrink-0">
        <Avatar src={item.actor.avatarUrl} name={item.actor.displayName} size={44} />
      </Link>
      <p className="min-w-0 flex-1 text-[14px] leading-snug text-ink">
        <Link href={`/u/${item.actor.username}`} className="font-bold hover:underline">
          {item.actor.displayName}
        </Link>{' '}
        {t(VERB[item.kind])}{' '}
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

function Section({ title, items, following, t }: {
  title: string; items: ActivityItem[]; following: Set<string>; t: T;
}) {
  return (
    <section className="mt-5 first:mt-2">
      <h2 className="mb-1.5 px-1 text-[15px] font-bold text-ink">{title}</h2>
      <ul className="k-card divide-y divide-line !rounded-[24px] px-4">
        {items.map((item) => (
          <Row key={`${item.kind}-${item.id}`} item={item} followsBack={following.has(item.actor.id)} t={t} />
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

  const [items, seenAt, requestCount, firstRequests] = await Promise.all([
    listActivity(userId),
    activitySeenAt(userId),
    countFollowRequests(userId),
    listFollowRequests(userId, 2),
  ]);
  const t = getT();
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
      <TopBar title={t('nav.activity')} />
      <div className={`${PAGE_COLUMN} lg:flex lg:items-start lg:gap-8`}>
      <main className="k-enter w-full min-w-0 pb-10 pt-1 lg:max-w-[620px] lg:flex-1">
        {requestCount > 0 && (
          <Link
            href="/activity/requests"
            className="k-card mb-1 mt-2 flex items-center gap-3 !rounded-[24px] px-4 py-3 transition-colors hover:bg-ink/[0.03]"
          >
            <span className="relative h-11 w-11 shrink-0">
              {firstRequests.slice(0, 2).map((r, i) => (
                <span
                  key={r.from.id}
                  className={`absolute rounded-full ring-2 ring-surface ${i === 0 ? 'left-0 top-0' : 'bottom-0 right-0'}`}
                >
                  <Avatar src={r.from.avatarUrl} name={r.from.displayName} size={firstRequests.length > 1 ? 30 : 44} />
                </span>
              ))}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-bold text-ink">{t('activity.requests')}</span>
              <span className="block truncate text-[13px] text-muted">
                {firstRequests[0]
                  ? requestCount > 1
                    ? t('activity.requestsMany', { name: firstRequests[0].from.username, n: requestCount - 1 })
                    : t('activity.requestsOne', { name: firstRequests[0].from.username })
                  : t('activity.requestsNone')}
              </span>
            </span>
            <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-accent px-1.5 text-[12px] font-bold text-bg">
              {requestCount}
            </span>
            <ChevronRightIcon size={17} className="shrink-0 text-muted/70" />
          </Link>
        )}
        {items.length === 0 ? (
          <Empty title={t('activity.emptyTitle')} body={t('activity.emptyBody')} />
        ) : (
          <>
            {fresh.length > 0 && <Section title={t('common.new')} items={fresh} following={following} t={t} />}
            {earlier.length > 0 && <Section title={t('common.earlier')} items={earlier} following={following} t={t} />}
          </>
        )}
      </main>
      <FeedAside viewerId={userId} />
      </div>
    </>
  );
}
