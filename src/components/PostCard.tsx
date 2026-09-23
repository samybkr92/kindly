'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import type { PublicPost } from '@/lib/db/dto';
import { toggleLikeAction, toggleRepostAction, deletePostAction } from '@/app/actions/posts';
import { Avatar } from './ui/primitives';
import { SpotifyEmbed } from './SpotifyEmbed';
import { MediaCarousel } from './MediaCarousel';
import { CommentIcon, HeartIcon, MoreIcon, RepostIcon } from './ui/icons';

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/**
 * A post in the feed. Likes and reposts are public in Kindly, so the counts are
 * always shown — there is no hidden-count mode to branch on.
 */
export function PostCard({
  post,
  viewerId,
  onOpenReport,
  linkMedia = true,
}: {
  post: PublicPost;
  viewerId: string | null;
  onOpenReport?: (postId: string) => void;
  /** Off on the post page itself, where tapping the photo has nowhere to go. */
  linkMedia?: boolean;
}) {
  const [liked, setLiked] = useState(post.viewerHasLiked);
  const [likeCount, setLikeCount] = useState(post.likeCount);
  const [reposted, setReposted] = useState(post.viewerHasReposted);
  const [repostCount, setRepostCount] = useState(post.repostCount);
  const [deleted, setDeleted] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [, startTransition] = useTransition();

  const isMine = viewerId === post.author.id;
  if (deleted) return null;

  function like() {
    // Optimistic, then reconciled with the server's authoritative count.
    const next = !liked;
    setLiked(next);
    setLikeCount((c) => c + (next ? 1 : -1));
    startTransition(async () => {
      const res = await toggleLikeAction(post.id);
      if (res.ok) {
        setLiked(res.data.liked);
        setLikeCount(res.data.count);
      } else {
        setLiked(!next);
        setLikeCount((c) => c + (next ? -1 : 1));
      }
    });
  }

  function repost() {
    const next = !reposted;
    setReposted(next);
    setRepostCount((c) => c + (next ? 1 : -1));
    startTransition(async () => {
      const res = await toggleRepostAction(post.id);
      if (res.ok) {
        setReposted(res.data.reposted);
        setRepostCount(res.data.count);
      } else {
        setReposted(!next);
        setRepostCount((c) => c + (next ? -1 : 1));
      }
    });
  }

  const pill =
    'inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold tabular-nums ' +
    'transition-[background-color,color,transform] duration-150 active:scale-95';

  return (
    <article className="k-card overflow-hidden !rounded-[28px]">
      {post.repostedBy && (
        <p className="flex items-center gap-1.5 px-4 pb-2.5 pt-3 text-[12px] font-medium text-muted">
          <RepostIcon size={13} />
          <Link href={`/u/${post.repostedBy.username}`} className="hover:underline">
            {post.repostedBy.displayName}
          </Link>
          <span>reposted</span>
        </p>
      )}

      {/* Image first: the author and the menu float on the photo as dark
          glass, which stays legible on any picture in any mode. */}
      <div className="relative">
        <MediaCarousel
          media={post.media}
          alt={post.caption ?? ''}
          href={linkMedia ? `/p/${post.id}` : undefined}
        />

        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
          <Link
            href={`/u/${post.author.username}`}
            className="k-chip-photo pointer-events-auto flex min-w-0 items-center gap-2 rounded-full py-1 pl-1 pr-3.5"
          >
            <Avatar src={post.author.avatarUrl} name={post.author.displayName} size={30} />
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-[13px] font-semibold">{post.author.displayName}</span>
              <span className="block truncate text-[11px] text-white/75">
                @{post.author.username} · {timeAgo(post.createdAt)}
              </span>
            </span>
          </Link>

          <div className="pointer-events-auto relative">
            <button
              type="button"
              aria-label={isMine ? 'Post options' : 'Report this post'}
              aria-expanded={menuOpen}
              className="k-chip-photo flex h-9 w-9 items-center justify-center rounded-full transition-transform active:scale-90"
              onClick={() => setMenuOpen((v) => !v)}
            >
              <MoreIcon size={18} />
            </button>

            {menuOpen && (
              <div className="absolute right-0 top-full z-20 mt-2 w-44 overflow-hidden rounded-2xl bg-surface shadow-float">
                {isMine ? (
                  <button
                    type="button"
                    className="block w-full px-4 py-3 text-left text-sm font-medium text-red-600 hover:bg-red-500/5"
                    onClick={() => {
                      setMenuOpen(false);
                      if (!confirm('Delete this post? This cannot be undone.')) return;
                      startTransition(async () => {
                        const res = await deletePostAction(post.id);
                        if (res.ok) setDeleted(true);
                      });
                    }}
                  >
                    Delete post
                  </button>
                ) : (
                  onOpenReport && (
                    <button
                      type="button"
                      className="block w-full px-4 py-3 text-left text-sm font-medium text-ink hover:bg-ink/5"
                      onClick={() => { setMenuOpen(false); onOpenReport(post.id); }}
                    >
                      Report
                    </button>
                  )
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 px-4 pb-4 pt-3.5">
        {/* Counts are always shown: likes and reposts are public in kindly. */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={like}
            aria-pressed={liked}
            aria-label={liked ? `Unlike, ${likeCount} likes` : `Like, ${likeCount} likes`}
            className={`${pill} ${liked ? 'bg-like/10 text-like' : 'bg-ink/[0.06] text-ink/80 hover:bg-ink/10'}`}
          >
            <HeartIcon size={18} filled={liked} className={liked ? 'k-pop' : undefined} />
            <span>{likeCount}</span>
          </button>

          <button
            type="button"
            onClick={repost}
            aria-pressed={reposted}
            aria-label={reposted ? `Undo repost, ${repostCount} reposts` : `Repost, ${repostCount} reposts`}
            className={`${pill} ${reposted ? 'bg-ink text-bg' : 'bg-ink/[0.06] text-ink/80 hover:bg-ink/10'}`}
          >
            <RepostIcon size={18} />
            <span>{repostCount}</span>
          </button>

          <Link
            href={`/p/${post.id}`}
            aria-label={`${post.commentCount} comments`}
            className={`${pill} bg-ink/[0.06] text-ink/80 hover:bg-ink/10`}
          >
            <CommentIcon size={18} />
            <span>{post.commentCount}</span>
          </Link>
        </div>

        {post.caption && (
          <p className="whitespace-pre-wrap text-[15px] leading-[1.5] text-ink">{post.caption}</p>
        )}

        {post.songUrl && <SpotifyEmbed url={post.songUrl} />}

        {post.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {post.tags.map((t) => (
              <Link
                key={t}
                href={`/explore?tag=${encodeURIComponent(t)}`}
                className="rounded-full bg-ink/[0.06] px-3 py-1 text-xs font-medium text-muted hover:text-ink"
              >
                #{t}
              </Link>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
