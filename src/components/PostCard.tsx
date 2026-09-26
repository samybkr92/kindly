'use client';

import Link from 'next/link';
import { useRef, useState, useTransition } from 'react';
import type { PublicPost } from '@/lib/db/dto';
import { toggleLikeAction, toggleRepostAction, deletePostAction } from '@/app/actions/posts';
import { togglePinAction } from '@/app/actions/kindness';
import { Avatar } from './ui/primitives';
import { SpotifyEmbed } from './SpotifyEmbed';
import { SongPill, SongSpeaker } from './music/PostSong';
import { timeAgo } from '@/lib/format';
import { MediaCarousel } from './MediaCarousel';
import { RichText } from './RichText';
import { SaveButton } from './SaveButton';
import { ShareButton } from './ShareButton';
import { CommentIcon, HeartIcon, MoreIcon, RepostIcon } from './ui/icons';
import { ChartIcon } from './ui/icons-more';
import { ReactionPicker } from './ReactionPicker';
import { PostInsightsModal } from './PostInsightsModal';
import { OverlayLayer } from './media/OverlayEditor';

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
  const [showInsights, setShowInsights] = useState(false);
  const [pinned, setPinned] = useState(post.pinned);
  const [menuNote, setMenuNote] = useState<string | null>(null);
  const [burst, setBurst] = useState(0);
  const lastTap = useRef(0);
  const [, startTransition] = useTransition();

  // Double-tap (or double-click) the photo to like it, Instagram-style. A
  // second double-tap never un-likes; the heart blooms either way. Swipes
  // through a carousel cancel the pointer, so they never count as taps.
  function onMediaTap(e: React.PointerEvent) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const now = Date.now();
    if (now - lastTap.current < 320) {
      lastTap.current = 0;
      setBurst((b) => b + 1);
      if (!liked && viewerId) like();
    } else {
      lastTap.current = now;
    }
  }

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
      <div className="relative" onPointerUp={onMediaTap}>
        <MediaCarousel media={post.media} alt={post.caption ?? ''} />
        <OverlayLayer overlays={post.overlays} song={post.song} />

        {burst > 0 && (
          <span
            key={burst}
            aria-hidden
            className="k-heart-burst pointer-events-none absolute inset-0 flex items-center justify-center text-white drop-shadow-[0_6px_18px_rgb(0_0_0/0.45)]"
          >
            <HeartIcon size={104} filled />
          </span>
        )}

        {post.song && <SongSpeaker song={post.song} />}

        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
          <div className="flex min-w-0 flex-col items-start gap-1.5">
            <Link
              href={`/u/${post.author.username}`}
              className="k-chip-photo pointer-events-auto flex min-w-0 max-w-full items-center gap-2 rounded-full py-1 pl-1 pr-3.5"
            >
              <Avatar src={post.author.avatarUrl} name={post.author.displayName} size={30} />
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-[13px] font-semibold">{post.author.displayName}</span>
                <span className="block truncate text-[11px] text-white/75">
                  @{post.author.username} · {timeAgo(post.createdAt)}
                </span>
              </span>
            </Link>
            {/* The song, Instagram-style: under the author, on the photo. */}
            {post.song && <SongPill song={post.song} />}
          </div>

          <div className="pointer-events-auto relative">
            <button
              type="button"
              aria-label={isMine ? 'Post options' : 'Report this post'}
              aria-expanded={menuOpen}
              className="k-chip-photo flex h-9 w-9 items-center justify-center rounded-full transition-transform active:scale-90"
              onClick={() => {
                setMenuOpen((v) => !v);
                setMenuNote(null);
              }}
            >
              <MoreIcon size={18} />
            </button>

            {menuOpen && (
              <div className="absolute right-0 top-full z-20 mt-2 w-48 overflow-hidden rounded-2xl bg-surface shadow-float">
                <button
                  type="button"
                  className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-medium text-ink hover:bg-ink/5"
                  onClick={() => {
                    setMenuOpen(false);
                    setShowInsights(true);
                  }}
                >
                  <ChartIcon size={16} />
                  <span>View Insights</span>
                </button>
                {isMine && (
                  <button
                    type="button"
                    className="block w-full px-4 py-3 text-left text-sm font-medium text-ink hover:bg-ink/5"
                    onClick={() => {
                      startTransition(async () => {
                        const res = await togglePinAction(post.id);
                        if (res.ok) {
                          setPinned(res.data.pinned);
                          setMenuOpen(false);
                        } else {
                          setMenuNote(res.error);
                        }
                      });
                    }}
                  >
                    {pinned ? 'Unpin from profile' : 'Pin to profile'}
                  </button>
                )}
                {menuNote && <p className="px-4 pb-2 text-[12px] leading-snug text-muted">{menuNote}</p>}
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
          <ReactionPicker
            liked={liked}
            likeCount={likeCount}
            onToggleLike={() => like()}
          />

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

          <div className="ml-auto flex items-center gap-2">
            {viewerId && (
              <SaveButton
                postId={post.id}
                className={`${pill} !px-3 bg-ink/[0.06] text-ink/80 hover:bg-ink/10`}
              />
            )}
            <ShareButton
              path={`/p/${post.id}`}
              title={post.caption?.slice(0, 80) || `Post by ${post.author.displayName}`}
              className={`${pill} !px-3 bg-ink/[0.06] text-ink/80 hover:bg-ink/10`}
            />
          </div>
        </div>

        {post.caption && (
          <p className="whitespace-pre-wrap break-words text-[15px] leading-[1.5] text-ink">
            <RichText text={post.caption} />
          </p>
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

      {showInsights && (
        <PostInsightsModal
          likeCount={likeCount}
          repostCount={repostCount}
          commentCount={post.commentCount}
          createdAt={post.createdAt}
          onClose={() => setShowInsights(false)}
        />
      )}
    </article>
  );
}
