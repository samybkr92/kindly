import { notFound } from 'next/navigation';
import Link from 'next/link';
import { getSessionUserId } from '@/lib/auth/session';
import { getProfileByUsername } from '@/lib/db/repositories/profiles';
import { getUserPosts } from '@/lib/db/repositories/posts';
import { listAchievements, listBoards } from '@/lib/db/repositories/boards';
import { followState } from '@/lib/db/repositories/requests';
import { getT } from '@/lib/i18n/server';
import { LockIcon } from '@/components/ui/icons-more';
import { toObjectId } from '@/lib/db/dto';
import { Avatar } from '@/components/ui/primitives';
import { KindWords } from '@/components/kind/KindWords';
import { listKindWords } from '@/lib/db/repositories/kindwords';
import { OPEN_TO_LABEL } from '@/lib/profile/open-to';
import { SlidersIcon } from '@/components/ui/icons';
import { BackButton } from '@/components/BackButton';
import { RichText } from '@/components/RichText';
import { ShareButton } from '@/components/ShareButton';
import { ProfileTabs } from './ProfileTabs';
import { ProfileActions } from './ProfileActions';
import { sized } from '@/lib/media/src';
import { getProfileHighlights } from '@/lib/profile/highlights';
import { StoryHighlights } from '@/components/story/StoryHighlights';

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

function Stat({ value, label, href }: { value: number; label: string; href?: string }) {
  const body = (
    <div className="flex flex-col-reverse">
      <span className="text-xs font-medium text-muted">{label}</span>
      <span className="text-[26px] font-extrabold leading-tight tracking-[-0.03em] text-ink">
        {value}
      </span>
    </div>
  );
  return href ? (
    <Link href={href} className="-m-1 rounded-2xl p-1 transition-colors hover:bg-ink/[0.05]">
      {body}
    </Link>
  ) : (
    body
  );
}

/**
 * A profile, built like a cover: the person's photo runs full-bleed behind
 * everything, and a frosted panel floats over it carrying the name — set
 * huge, one word per line — the handle, bio, numbers and interests. Below it,
 * the archive and the rest behind a segmented control.
 *
 * Renders in the profile owner's mode, so visiting someone's page genuinely
 * feels like their space.
 */
export default async function ProfilePage({ params }: { params: { username: string } }) {
  const viewerId = await getSessionUserId();
  const profile = await getProfileByUsername(params.username, viewerId);
  if (!profile) notFound();

  const profileId = toObjectId(profile.id)!;
  const isSelf = viewerId?.equals(profileId) ?? false;

  const [posts, boards, achievements, state, kindWords] = await Promise.all([
    getUserPosts(profileId, viewerId),
    listBoards(profileId, viewerId),
    listAchievements(profileId, viewerId),
    viewerId && !isSelf ? followState(viewerId, profileId) : Promise.resolve('none' as const),
    listKindWords(profileId, viewerId),
  ]);
  // A private account shows its header to everyone, and the rest only to
  // the people it let in.
  const locked = profile.isPrivate && !isSelf && state !== 'following';
  const firstName = profile.displayName.split(/\s+/)[0];
  const t = getT();

  const hero = profile.bannerUrl ?? profile.avatarUrl;
  const chip = 'k-chip-photo flex h-10 items-center rounded-full text-[13px] font-semibold';

  return (
    <div data-theme={profile.themePreset} className="min-h-lvh bg-bg text-ink">
      <main className="k-enter relative mx-auto w-full max-w-2xl pb-16 lg:max-w-4xl">
        {/* The cover: photo (or a mode-toned field), a scrim under the top
            bar, and a fade into the page at the bottom. */}
        <div className="absolute inset-x-0 top-0 h-[430px] overflow-hidden sm:h-[500px] sm:rounded-b-[44px]">
          {hero ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={sized(hero, 672)} alt="" className="h-full w-full object-cover" fetchPriority="high" />
          ) : (
            <div className="k-hero-fallback h-full w-full" />
          )}
          <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/40 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-bg via-bg/50 to-transparent" />
        </div>

        {/* Floating top bar, on the photo. */}
        <div
          className="relative z-10 flex items-center justify-between gap-2 px-4"
          style={{ paddingTop: 'max(16px, env(safe-area-inset-top))' }}
        >
          {isSelf ? (
            <Link href="/settings" aria-label={t('nav.settings')} className={`${chip} w-10 justify-center`}>
              <SlidersIcon size={19} />
            </Link>
          ) : (
            <BackButton fallback={viewerId ? '/feed' : '/explore'} className="k-chip-photo" />
          )}
          <span className={`${chip} min-w-0 gap-1.5 truncate px-4`}>
            {profile.isPrivate && <LockIcon size={14} className="shrink-0" />}
            <span className="truncate">@{profile.username}</span>
          </span>
          {isSelf ? (
            <Link href="/settings" className={`${chip} px-4 transition-transform`}>
              {t('profile.edit')}
            </Link>
          ) : (
            <ShareButton
              path={`/u/${profile.username}`}
              title={`${profile.displayName} on kindly`}
              className={`${chip} w-10 justify-center`}
            />
          )}
        </div>

        {/* The panel. */}
        <section className="relative z-10 px-3 pt-[150px] sm:px-5 sm:pt-[200px]">
          <div className="k-panel rounded-[32px] p-5 sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <h1 className="min-w-0 break-words text-[44px] font-extrabold leading-[0.92] tracking-[-0.045em] text-ink sm:text-[58px]">
                {profile.displayName.split(/\s+/).map((word, i) => (
                  <span key={i} className="block">
                    {word}
                  </span>
                ))}
              </h1>
              <span className="relative mt-1 shrink-0">
                <span className="k-avatar-ring">
                  <Avatar src={profile.avatarUrl} name={profile.displayName} size={58} />
                </span>
                {/* Their note, Instagram-style: a thought bubble over the photo. */}
                {profile.note && (
                  <span className="absolute -top-9 right-0 max-w-[150px] rounded-2xl bg-raised px-2.5 py-1.5 text-[11.5px] font-medium leading-tight text-ink shadow-float">
                    <span className="line-clamp-2 break-words">{profile.note}</span>
                    <span className="absolute -bottom-1 right-5 h-2.5 w-2.5 rounded-full bg-raised" />
                  </span>
                )}
              </span>
            </div>

            <p className="mt-3 text-[13px] font-medium text-muted">
              {['@' + profile.username, profile.pronouns, profile.location].filter(Boolean).join(' · ')}
            </p>

            {profile.bio && (
              <p className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed text-ink/90">
                <RichText text={profile.bio} />
              </p>
            )}

            {/* The most "alive" About section, surfaced in the header. */}
            {profile.about.currently.length > 0 && (
              <p className="mt-2 text-[13px] text-muted">
                {profile.about.currently.slice(0, 2).map((c, i) => (
                  <span key={i}>
                    {i > 0 && ' · '}
                    {c.kind === 'listening' ? 'Listening to' : c.kind[0].toUpperCase() + c.kind.slice(1)}{' '}
                    <span className="font-medium text-ink">{c.value}</span>
                  </span>
                ))}
              </p>
            )}

            {profile.openTo.length > 0 && (
              <div className="mt-3.5">
                <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted">{t('profile.openTo')}</p>
                <ul className="mt-1.5 flex flex-wrap gap-1.5">
                  {profile.openTo.map((o) => (
                    <li key={o}>
                      <Link
                        href={`/explore?open=${o}`}
                        className="flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-[12.5px] font-semibold text-ink transition-colors hover:bg-ink/[0.06]"
                      >
                        <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-accent" />
                        {OPEN_TO_LABEL[o]}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-5 grid grid-cols-3 gap-2">
              <Stat
                value={profile.followerCount}
                label={t('profile.followers')}
                href={locked ? undefined : `/u/${profile.username}/followers`}
              />
              <Stat
                value={profile.followingCount}
                label={t('profile.following')}
                href={locked ? undefined : `/u/${profile.username}/following`}
              />
              <Stat value={profile.postCount} label={t('profile.posts')} />
            </div>

            {profile.tags.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {profile.tags.map((t) => (
                  <Link
                    key={t}
                    href={`/explore?tag=${encodeURIComponent(t)}`}
                    className="rounded-full bg-ink/[0.08] px-3 py-1.5 text-xs font-medium text-ink/80
                               transition-colors hover:bg-ink/[0.14] hover:text-ink"
                  >
                    @{t}
                  </Link>
                ))}
              </div>
            )}

            {!isSelf && (
              <div className="mt-5">
                <ProfileActions
                  profileId={profile.id}
                  username={profile.username}
                  displayName={profile.displayName}
                  signedIn={Boolean(viewerId)}
                  initialFollowing={state === 'following'}
                  initialRequested={state === 'requested'}
                />
              </div>
            )}
          </div>
        </section>

        {locked ? (
          <section className="relative z-10 mx-3 mt-6 flex flex-col items-center gap-2 rounded-[28px] border border-line px-6 py-12 text-center sm:mx-5">
            <span className="mb-1 flex h-16 w-16 items-center justify-center rounded-full border-[1.5px] border-ink text-ink">
              <LockIcon size={28} />
            </span>
            <h2 className="text-[17px] font-extrabold tracking-[-0.02em] text-ink">{t('profile.lockedTitle')}</h2>
            <p className="max-w-xs text-[14px] leading-relaxed text-muted">
              {state === 'requested'
                ? t('profile.lockedRequested', { name: firstName })
                : t('profile.lockedBody', { name: firstName })}
            </p>
          </section>
        ) : (
        <>
        <div className="relative z-10 px-3 sm:px-5">
          <StoryHighlights
            highlights={getProfileHighlights(profile.username, profile.avatarUrl)}
            author={{
              id: profile.id,
              username: profile.username,
              displayName: profile.displayName,
              avatarUrl: profile.avatarUrl,
            }}
          />
        </div>

        <div className="relative z-10 px-3 sm:px-5">
          <KindWords
            profileId={profile.id}
            name={profile.displayName.split(/\s+/)[0]}
            initial={kindWords}
            isSelf={isSelf}
            signedIn={Boolean(viewerId)}
          />
        </div>

        <div className="relative z-10 mt-6 px-3 sm:px-5">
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
        </>
        )}
      </main>
    </div>
  );
}
