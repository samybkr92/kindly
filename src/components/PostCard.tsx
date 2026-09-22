'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import type { PublicPost } from '@/lib/db/dto';
import { toggleLikeAction, toggleRepostAction, deletePostAction } from '@/app/actions/posts';
import { Avatar, Card } from './ui/primitives';
import { SpotifyEmbed } from './SpotifyEmbed';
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
}: {
  post: PublicPost;
  viewerId: string | null;
  onOpenReport?: (postId: string) => void;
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

  return (
    <Card className="overflow-hidden">
      {post.repostedBy && (
        <p className="flex items-center gap-1.5 px-4 pt-3 text-[12px] text-muted">
          <RepostIcon size={13} />
          <Link href={`/u/${post.repostedBy.username}`} className="hover:underline">
            {post.repostedBy.displayName}
          </Link>
          <span>reposted</span>
        </p>
      )}

      <div className="flex items-center gap-2.5 px-4 py-3.5">
        <Link href={`/u/${post.author.username}`}>
          <Avatar src={post.author.avatarUrl} name={post.author.displayName} size={36} />
        </Link>
        <div className="min-w-0 flex-1">
          <Link href={`/u/${post.author.username}`} className="block truncate font-display text-[15px] leading-tight text-ink hover:underline">
            {post.author.displayName}
          </Link>
          <p className="truncate text-[12px] text-muted">@{post.author.username} · {timeAgo(post.createdAt)}</p>
        </div>

        <div className="relative">
          <button
            type="button"
            aria-label={isMine ? 'Post options' : 'Report this post'}
            aria-expanded={menuOpen}
            className="-mr-1.5 flex h-9 w-9 items-center justify-center rounded-full
                       text-muted transition-colors hover:bg-ink/5 hover:text-ink"
            onClick={() => setMenuOpen((v) => !v)}
          >
            <MoreIcon size={18} />
          </button>

          {menuOpen && (
            <div className="k-card absolute right-0 top-full z-20 mt-1 w-40 overflow-hidden bg-surface">
              {isMine ? (
                <button
                  type="button"
                  className="block w-full px-3.5 py-2.5 text-left text-sm text-red-600 hover:bg-red-500/5"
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
                    className="block w-full px-3.5 py-2.5 text-left text-sm text-ink hover:bg-ink/5"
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

      <Link href={`/p/${post.id}`} className="k-media block overflow-hidden">
        {post.mediaType === 'video' ? (
          <video
            src={post.mediaUrl}
            className="max-h-[70vh] w-full object-cover"
            controls
            playsInline
            preload="metadata"
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={post.mediaUrl} alt={post.caption ?? ''} className="max-h-[70vh] w-full object-cover" loading="lazy" />
        )}
      </Link>

      <div className="flex flex-col gap-2.5 px-4 py-3">
        {/* Counts are always shown: likes and reposts are public in kindly,
            so there is no hidden-count mode to branch on. */}
        <div className="-ml-2 flex items-center gap-1">
          <button
            type="button"
            onClick={like}
            aria-pressed={liked}
            aria-label={liked ? `Unlike, ${likeCount} likes` : `Like, ${likeCount} likes`}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-2.5 text-[13px]
                        transition-colors hover:bg-ink/5
                        ${liked ? 'text-accent' : 'text-muted hover:text-ink'}`}
          >
            <HeartIcon size={19} filled={liked} className={liked ? "k-pop" : undefined} />
            <span className="tabular-nums">{likeCount}</span>
          </button>

          <button
            type="button"
            onClick={repost}
            aria-pressed={reposted}
            aria-label={reposted ? `Undo repost, ${repostCount} reposts` : `Repost, ${repostCount} reposts`}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-2.5 text-[13px]
                        transition-colors hover:bg-ink/5
                        ${reposted ? 'text-accent' : 'text-muted hover:text-ink'}`}
          >
            <RepostIcon size={19} />
            <span className="tabular-nums">{repostCount}</span>
          </button>

          <Link
            href={`/p/${post.id}`}
            aria-label={`${post.commentCount} comments`}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-2.5 text-[13px]
                       text-muted transition-colors hover:bg-ink/5 hover:text-ink"
          >
            <CommentIcon size={19} />
            <span className="tabular-nums">{post.commentCount}</span>
          </Link>
        </div>

        {post.caption && <p className="whitespace-pre-wrap text-[14.5px] leading-[1.55] text-ink/90">{post.caption}</p>}

        {post.songUrl && <SpotifyEmbed url={post.songUrl} />}

        {post.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {post.tags.map((t) => (
              <Link key={t} href={`/explore?tag=${encodeURIComponent(t)}`} className="rounded-full border border-line px-2.5 py-0.5 text-xs text-muted hover:text-ink">
                {t}
              </Link>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}
