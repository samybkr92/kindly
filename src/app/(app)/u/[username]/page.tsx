import { notFound } from 'next/navigation';
import Link from 'next/link';
import { getSessionUserId } from '@/lib/auth/session';
import { getProfileByUsername } from '@/lib/db/repositories/profiles';
import { getUserPosts } from '@/lib/db/repositories/posts';
import { listAchievements, listBoards } from '@/lib/db/repositories/boards';
import { isFollowing } from '@/lib/db/repositories/social';
import { toObjectId } from '@/lib/db/dto';
import { Avatar, Card } from '@/components/ui/primitives';
import { ProfileTabs } from './ProfileTabs';
import { ProfileActions } from './ProfileActions';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: { username: string } }) {
  const viewerId = await getSessionUserId();
  const profile = await getProfileByUsername(params.username, viewerId);
  if (!profile) return { title: 'Not found' };
  return {
    title: `${profile.displayName} (@${profile.username})`,
    description: profile.bio ?? `${profile.displayName} on kindly.`,
  };
}

/**
 * A profile. Grid-first, the way Pinterest reads — the archive is the point,
 * not a chronological wall. Renders in the profile owner's theme preset, so
 * visiting someone's page genuinely feels like their space.
 */
export default async function ProfilePage({ params }: { params: { username: string } }) {
  const viewerId = await getSessionUserId();
  const profile = await getProfileByUsername(params.username, viewerId);
  if (!profile) notFound();

  const profileId = toObjectId(profile.id)!;
  const isSelf = viewerId?.equals(profileId) ?? false;

  const [posts, boards, achievements, following] = await Promise.all([
    getUserPosts(profileId, viewerId),
    listBoards(profileId, viewerId),
    listAchievements(profileId, viewerId),
    viewerId && !isSelf ? isFollowing(viewerId, profileId) : Promise.resolve(false),
  ]);

  return (
    <div data-theme={profile.themePreset} className="min-h-dvh bg-bg text-ink">
      <main className="k-enter mx-auto w-full max-w-2xl pb-16">
        <div className="h-36 w-full bg-ink/10 sm:h-48">
          {profile.bannerUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={profile.bannerUrl} alt="" className="h-full w-full object-cover" />
          )}
        </div>

        <div className="px-4">
          <div className="-mt-10 flex items-end justify-between gap-3">
            <span className="rounded-full ring-4 ring-bg">
              <Avatar src={profile.avatarUrl} name={profile.displayName} size={84} />
            </span>
            <ProfileActions
              profileId={profile.id}
              username={profile.username}
              displayName={profile.displayName}
              isSelf={isSelf}
              signedIn={Boolean(viewerId)}
              initialFollowing={following}
            />
          </div>

          <div className="mt-3">
            <h1 className="font-display text-2xl text-ink">{profile.displayName}</h1>
            <p className="text-sm text-muted">
              {['@' + profile.username, profile.pronouns, profile.location]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>

          {profile.bio && (
            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-ink">{profile.bio}</p>
          )}

          {/* The most "alive" About section, surfaced in the header so a
              visitor sees what someone is into right now without a tab. */}
          {profile.about.currently.length > 0 && (
            <p className="mt-2 text-sm text-muted">
              {profile.about.currently.slice(0, 2).map((c, i) => (
                <span key={i}>
                  {i > 0 && ' · '}
                  {c.kind === 'listening' ? 'Listening to' : c.kind[0].toUpperCase() + c.kind.slice(1)}{' '}
                  <span className="text-ink">{c.value}</span>
                </span>
              ))}
            </p>
          )}

          {profile.tags.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {profile.tags.map((t) => (
                <Link
                  key={t}
                  href={`/explore?tag=${encodeURIComponent(t)}`}
                  className="rounded-full border border-line px-2.5 py-0.5 text-xs text-muted hover:text-ink"
                >
                  {t}
                </Link>
              ))}
            </div>
          )}

          <div className="mt-4 flex gap-5 text-sm">
            <span className="text-ink"><b className="tabular-nums">{profile.postCount}</b> <span className="text-muted">posts</span></span>
            <span className="text-ink"><b className="tabular-nums">{profile.followerCount}</b> <span className="text-muted">followers</span></span>
            <span className="text-ink"><b className="tabular-nums">{profile.followingCount}</b> <span className="text-muted">following</span></span>
          </div>
        </div>

        <div className="mt-6 px-4">
          <ProfileTabs
            posts={posts.items}
            postsCursor={posts.nextCursor}
            boards={boards}
            achievements={achievements}
            viewerId={viewerId?.toHexString() ?? null}
            profileId={profile.id}
            about={profile.about}
            isSelf={isSelf}
          />
        </div>
      </main>
    </div>
  );
}
