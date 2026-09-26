import { ObjectId } from 'mongodb';
import type { Song } from '@/lib/music/types';
import { normalizeTheme, type KindWordStatus, type OpenTo } from '../validation/schemas';
import type {
  AchievementDoc, BoardDoc, CommentDoc, ConversationDoc,
  MediaItem, MessageDoc, PostDoc, ProfileAbout, ProfileDoc, ReportDoc, StoryDoc, ThemePreset,
} from './types';
import type { MediaOverlay } from '@/lib/media/overlays';

/**
 * Data transfer objects.
 *
 * Server Components cannot hand an ObjectId or a Date to a Client Component —
 * neither survives serialisation. Every repository returns one of these shapes
 * instead of a raw document, which also means a document can grow private
 * fields without them leaking to the browser by default.
 */

export interface PublicProfile {
  id: string;
  username: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  bannerUrl: string | null;
  themePreset: ThemePreset;
  accentColor: string | null;
  tags: string[];
  pronouns: string | null;
  location: string | null;
  about: ProfileAbout;
  openTo: OpenTo[];
  /** The live note, if one hasn't expired. */
  note: string | null;
  pinnedPostIds: string[];
  isPrivate: boolean;
  followerCount: number;
  followingCount: number;
  postCount: number;
  createdAt: string;
}

export interface PublicKindWord {
  id: string;
  from: ProfileMini;
  text: string;
  status: KindWordStatus;
  updatedAt: string;
}

export interface ProfileMini {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface PublicPost {
  id: string;
  author: ProfileMini;
  caption: string | null;
  /** The cover, for grids and tiles. */
  mediaUrl: string;
  mediaType: 'image' | 'video';
  /** Every item in order — one for single posts, up to ten for carousels. */
  media: MediaItem[];
  songUrl: string | null;
  song: Song | null;
  overlays: MediaOverlay[];
  tags: string[];
  /** Public by design — Kindly does not hide these. */
  likeCount: number;
  repostCount: number;
  commentCount: number;
  createdAt: string;
  viewerHasLiked: boolean;
  viewerHasReposted: boolean;
  /** Set when this feed entry is somebody's repost of the post. */
  repostedBy: ProfileMini | null;
  /** Pinned to the top of its author's profile. */
  pinned: boolean;
}

export interface PublicStory {
  id: string;
  author: ProfileMini;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  song: Song | null;
  songStartSec: number;
  overlays: MediaOverlay[];
  createdAt: string;
  expiresAt: string;
}

export interface PublicComment {
  id: string;
  author: ProfileMini;
  content: string;
  createdAt: string;
  viewerCanDelete: boolean;
}

export interface PublicBoard {
  id: string;
  title: string;
  coverUrl: string | null;
  postCount: number;
  createdAt: string;
}

export interface PublicAchievement {
  id: string;
  title: string;
  description: string | null;
  date: string | null;
  icon: string | null;
}

export interface PublicMessage {
  id: string;
  senderId: string;
  content: string | null;
  mediaUrl: string | null;
  mediaType: 'image' | 'video' | null;
  call: MessageDoc['call'] | null;
  event: MessageDoc['event'] | null;
  createdAt: string;
  readAt: string | null;
  isMine: boolean;
  unsent: boolean;
  hearts: number;
  heartedByMe: boolean;
  /** A story this message replies to; `mine` when it was the viewer's story. */
  story: { mediaUrl: string; mediaType: 'image' | 'video'; mine: boolean } | null;
}

export interface PublicConversation {
  id: string;
  other: ProfileMini;
  lastMessageAt: string;
  unreadCount: number;
  preview: string | null;
  isRequest?: boolean;
}

export interface PublicReport {
  id: string;
  reporter: ProfileMini | null;
  reportedUserId: string | null;
  reportedPostId: string | null;
  reason: string;
  status: string;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Mappers
// ---------------------------------------------------------------------------

export function toProfileMini(p: ProfileDoc): ProfileMini {
  return {
    id: p._id.toHexString(),
    username: p.username,
    displayName: p.displayName,
    avatarUrl: p.avatarUrl ?? null,
  };
}

export function toPublicProfile(p: ProfileDoc): PublicProfile {
  return {
    id: p._id.toHexString(),
    username: p.username,
    displayName: p.displayName,
    bio: p.bio ?? null,
    avatarUrl: p.avatarUrl ?? null,
    bannerUrl: p.bannerUrl ?? null,
    themePreset: normalizeTheme(p.themePreset),
    accentColor: p.accentColor ?? null,
    tags: p.tags,
    pronouns: p.pronouns ?? null,
    location: p.location ?? null,
    about: {
      hobbies: p.hobbies ?? [],
      skills: p.skills ?? [],
      languages: p.languages ?? [],
      currently: p.currently ?? [],
      favorites: p.favorites ?? [],
      places: p.places ?? [],
      links: p.links ?? [],
    },
    openTo: p.openTo ?? [],
    note: p.note && p.note.expiresAt > new Date() ? p.note.text : null,
    pinnedPostIds: (p.pinnedPostIds ?? []).map((id) => id.toHexString()),
    isPrivate: Boolean(p.isPrivate),
    followerCount: p.followerCount,
    followingCount: p.followingCount,
    postCount: p.postCount,
    createdAt: p.createdAt.toISOString(),
  };
}

export function toPublicPost(
  post: PostDoc,
  author: ProfileDoc,
  opts: {
    viewerHasLiked?: boolean;
    viewerHasReposted?: boolean;
    repostedBy?: ProfileDoc | null;
  } = {}
): PublicPost {
  const pinned = Boolean(author.pinnedPostIds?.some((id) => id.equals(post._id)));
  return {
    id: post._id.toHexString(),
    author: toProfileMini(author),
    caption: post.caption ?? null,
    mediaUrl: post.mediaUrl,
    mediaType: post.mediaType,
    media: post.media?.length
      ? post.media.map((m) => ({ url: m.url, type: m.type }))
      : [{ url: post.mediaUrl, type: post.mediaType }],
    songUrl: post.songUrl ?? null,
    song: post.song ?? null,
    overlays: post.overlays ?? [],
    tags: post.tags,
    likeCount: post.likeCount,
    repostCount: post.repostCount,
    commentCount: post.commentCount,
    createdAt: post.createdAt.toISOString(),
    viewerHasLiked: opts.viewerHasLiked ?? false,
    viewerHasReposted: opts.viewerHasReposted ?? false,
    repostedBy: opts.repostedBy ? toProfileMini(opts.repostedBy) : null,
    pinned,
  };
}

export function toPublicStory(s: StoryDoc, author: ProfileDoc): PublicStory {
  return {
    id: s._id.toHexString(),
    author: toProfileMini(author),
    mediaUrl: s.mediaUrl,
    mediaType: s.mediaType,
    song: s.song ?? null,
    songStartSec: s.songStartSec ?? 0,
    overlays: s.overlays ?? [],
    createdAt: s.createdAt.toISOString(),
    expiresAt: s.expiresAt.toISOString(),
  };
}

export function toPublicComment(
  c: CommentDoc,
  author: ProfileDoc,
  viewerId: ObjectId | null
): PublicComment {
  return {
    id: c._id.toHexString(),
    author: toProfileMini(author),
    content: c.content,
    createdAt: c.createdAt.toISOString(),
    // Author or post owner, mirroring comments_delete_author_or_post_owner.
    viewerCanDelete: Boolean(
      viewerId && (c.authorId.equals(viewerId) || c.postAuthorId.equals(viewerId))
    ),
  };
}

export function toPublicBoard(b: BoardDoc): PublicBoard {
  return {
    id: b._id.toHexString(),
    title: b.title,
    coverUrl: b.coverUrl ?? null,
    postCount: b.postCount,
    createdAt: b.createdAt.toISOString(),
  };
}

export function toPublicAchievement(a: AchievementDoc): PublicAchievement {
  return {
    id: a._id.toHexString(),
    title: a.title,
    description: a.description ?? null,
    date: a.date ? a.date.toISOString() : null,
    icon: a.icon ?? null,
  };
}

export function toPublicMessage(m: MessageDoc, viewerId: ObjectId): PublicMessage {
  return {
    id: m._id.toHexString(),
    senderId: m.senderId.toHexString(),
    content: m.content ?? null,
    mediaUrl: m.mediaUrl ?? null,
    mediaType: m.mediaUrl ? (m.mediaType ?? 'image') : null,
    call: m.call ?? null,
    event: m.event ?? null,
    createdAt: m.createdAt.toISOString(),
    readAt: m.readAt ? m.readAt.toISOString() : null,
    isMine: m.senderId.equals(viewerId),
    unsent: Boolean(m.unsentAt),
    hearts: m.hearts?.length ?? 0,
    heartedByMe: Boolean(m.hearts?.some((h) => h.equals(viewerId))),
    story: m.story && !m.unsentAt
      ? { mediaUrl: m.story.mediaUrl, mediaType: m.story.mediaType, mine: m.story.authorId.equals(viewerId) }
      : null,
  };
}

export function toPublicConversation(
  c: ConversationDoc,
  other: ProfileDoc,
  unreadCount: number,
  preview: string | null,
  isRequest = false
): PublicConversation {
  return {
    id: c._id.toHexString(),
    other: toProfileMini(other),
    lastMessageAt: c.lastMessageAt.toISOString(),
    unreadCount,
    preview,
    isRequest,
  };
}

export function toPublicReport(r: ReportDoc, reporter: ProfileDoc | null): PublicReport {
  return {
    id: r._id.toHexString(),
    reporter: reporter ? toProfileMini(reporter) : null,
    reportedUserId: r.reportedUserId?.toHexString() ?? null,
    reportedPostId: r.reportedPostId?.toHexString() ?? null,
    reason: r.reason,
    status: r.status,
    createdAt: r.createdAt.toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Cursor pagination
//
// Kindly's feed is chronological and explicitly NOT infinite-scroll, so the
// cursor is opaque and one page is one deliberate "load more" tap.
// ---------------------------------------------------------------------------

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

export function encodeCursor(date: Date, id: ObjectId): string {
  return Buffer.from(`${date.toISOString()}|${id.toHexString()}`).toString('base64url');
}

export function decodeCursor(cursor: string): { date: Date; id: ObjectId } | null {
  try {
    const [iso, hex] = Buffer.from(cursor, 'base64url').toString('utf8').split('|');
    if (!iso || !hex || !ObjectId.isValid(hex)) return null;
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return null;
    return { date, id: new ObjectId(hex) };
  } catch {
    return null;
  }
}

/** Safe parse for an id arriving from a URL or form. */
export function toObjectId(value: string): ObjectId | null {
  return ObjectId.isValid(value) ? new ObjectId(value) : null;
}
