import Link from 'next/link';
import type { PublicPost } from '@/lib/db/dto';
import { Avatar } from './ui/primitives';
import { HeartIcon, PinIcon, PlayIcon } from './ui/icons';
import { MusicIcon } from './ui/icons-more';
import { sized } from '@/lib/media/src';
import { OverlayLayer } from './media/OverlayEditor';

/**
 * Compact renderings of a post for grids. The cover stands in for the whole
 * post; a badge says when there is more behind it (a carousel, or a video).
 */

function Cover({ post, className, width }: { post: PublicPost; className: string; width: number }) {
  return post.mediaType === 'video' ? (
    <video src={post.mediaUrl} className={className} muted playsInline preload="metadata" />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={sized(post.mediaUrl, width)} alt={post.caption ?? ''} className={className} loading="lazy" decoding="async" />
  );
}

function Badge({ post }: { post: PublicPost }) {
  const shadow = 'absolute right-2 top-2 text-white drop-shadow-[0_1px_2px_rgb(0_0_0/0.6)]';
  if (post.media.length > 1) {
    return (
      <span className={shadow} aria-label={`${post.media.length} photos and videos`}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
             strokeWidth="1.9" strokeLinejoin="round" aria-hidden>
          <rect x="7.5" y="3.5" width="13" height="13" rx="2.4" fill="currentColor" fillOpacity="0.25" />
          <path d="M16.5 20.5H6a2.5 2.5 0 0 1-2.5-2.5V7.5" strokeLinecap="round" />
        </svg>
      </span>
    );
  }
  if (post.mediaType === 'video') {
    return (
      <span className={shadow} aria-label="Video">
        <PlayIcon size={16} />
      </span>
    );
  }
  if (post.song) {
    return (
      <span className={shadow} aria-label={`With music: ${post.song.title}`}>
        <MusicIcon size={16} />
      </span>
    );
  }
  return null;
}

/** Instagram's profile grid: square tiles. */
export function PostTile({ post }: { post: PublicPost }) {
  return (
    <Link
      href={`/p/${post.id}`}
      className="group relative block aspect-square overflow-hidden rounded-[18px] bg-raised"
    >
      <Cover
        post={post}
        width={190}
        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
      />
      <OverlayLayer overlays={post.overlays} />
      <Badge post={post} />
      {post.pinned && (
        <span
          aria-label="Pinned"
          className="absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm"
        >
          <PinIcon size={13} filled />
        </span>
      )}
    </Link>
  );
}

/**
 * Pinterest's pin: the photo at its own shape, caption and author beneath.
 * Used in the masonry grid on Explore.
 */
export function PinTile({ post }: { post: PublicPost }) {
  return (
    <article className="mb-4 break-inside-avoid">
      <Link
        href={`/p/${post.id}`}
        className="group relative block overflow-hidden rounded-2xl bg-raised"
      >
        <Cover
          post={post}
          width={640}
          className="block min-h-[220px] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <OverlayLayer overlays={post.overlays} />
        <Badge post={post} />
        <span
          className="absolute inset-x-0 bottom-0 flex items-center justify-end gap-1 bg-gradient-to-t
                     from-black/55 to-transparent px-2.5 pb-2 pt-8 text-[12px] font-medium text-white
                     opacity-0 transition-opacity group-hover:opacity-100"
        >
          <HeartIcon size={14} filled />
          <span className="tabular-nums">{post.likeCount}</span>
        </span>
      </Link>

      {post.caption && (
        <p className="mt-2 line-clamp-2 px-0.5 text-[13px] font-medium leading-snug text-ink">
          {post.caption}
        </p>
      )}
      <Link
        href={`/u/${post.author.username}`}
        className="mt-1.5 flex items-center gap-1.5 px-0.5 text-[12px] text-muted hover:text-ink"
      >
        <Avatar src={post.author.avatarUrl} name={post.author.displayName} size={20} />
        <span className="truncate">{post.author.displayName}</span>
      </Link>
    </article>
  );
}
