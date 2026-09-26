import type {
  CallSignalKind, CommentPermission, FeedbackKind, KindWordStatus, Locale, MessagePermission, NotifyKind, OpenTo, VibeId,
} from '../validation/schemas';
import type { ObjectId } from 'mongodb';
import type { Song } from '@/lib/music/types';
import type { MediaOverlay } from '@/lib/media/overlays';

/**
 * Document shapes for every Kindly collection.
 *
 * Counts are denormalised onto the parent document. In Kindly likes and reposts
 * are public, so a count is a value the app reads constantly and nobody is
 * allowed to hide — storing it inline turns "render a post" into one read
 * instead of three aggregations.
 */

export type ThemePreset = 'dark' | 'beige' | 'grey';
export type MediaType = 'image' | 'video';

/** One photo or video in a post. */
export interface MediaItem {
  url: string;
  type: MediaType;
}
export type ReportStatus = 'pending' | 'reviewed' | 'actioned' | 'dismissed';

export type HobbyLevel = 'curious' | 'learning' | 'regular' | 'obsessed';
export type LanguageLevel = 'basic' | 'conversational' | 'fluent' | 'native';
export type CurrentlyKind = 'reading' | 'listening' | 'watching' | 'making' | 'learning' | 'playing';
export type FavoriteKind = 'book' | 'film' | 'album' | 'artist' | 'food' | 'place' | 'game';
export type PlaceKind = 'home' | 'lived' | 'visited' | 'dream';

export interface Hobby { name: string; level: HobbyLevel; since?: number }
export interface Language { name: string; level: LanguageLevel }
export interface CurrentlyItem { kind: CurrentlyKind; value: string }
export interface Favorite { kind: FavoriteKind; value: string }
export interface Place { name: string; kind: PlaceKind }
export interface ProfileLink { label: string; url: string }

/** LinkedIn-shaped, but about the person rather than the job. */
export interface ProfileAbout {
  hobbies: Hobby[];
  skills: string[];
  languages: Language[];
  currently: CurrentlyItem[];
  favorites: Favorite[];
  places: Place[];
  links: ProfileLink[];
}

/** profiles._id is the Auth.js users._id — one identity, one profile. */
export interface ProfileDoc {
  _id: ObjectId;
  username: string;
  usernameLower: string;
  displayName: string;
  bio?: string;
  avatarUrl?: string;
  bannerUrl?: string;
  themePreset: ThemePreset;
  accentColor?: string;
  tags: string[];
  pronouns?: string;
  location?: string;
  /** About sections — optional because profiles created earlier lack them. */
  hobbies?: Hobby[];
  skills?: string[];
  languages?: Language[];
  currently?: CurrentlyItem[];
  favorites?: Favorite[];
  places?: Place[];
  links?: ProfileLink[];
  isAdmin: boolean;
  followerCount: number;
  followingCount: number;
  postCount: number;
  createdAt: Date;
  updatedAt: Date;
  /** When the owner last opened Activity; drives the unread dot. */
  activitySeenAt?: Date;
  /** What they'd love to be asked about ("Open to"). */
  openTo?: OpenTo[];
  /** A one-line note shown over their photo in the inbox until it expires. */
  note?: { text: string; expiresAt: Date };
  /** Up to three posts pinned to the top of their profile. */
  pinnedPostIds?: ObjectId[];
  /** Private: only approved followers see posts, stories, boards and kind words. */
  isPrivate?: boolean;
  /** The owner's own settings. Never part of a public profile. */
  prefs?: {
    messages?: MessagePermission;
    comments?: CommentPermission;
    notify?: Partial<Record<NotifyKind, boolean>>;
    notifyPausedUntil?: Date;
    locale?: Locale;
  };
}

/** Someone asked to follow a private account; it becomes a follow when approved. */
export interface FollowRequestDoc {
  _id: ObjectId;
  fromId: ObjectId;
  toId: ObjectId;
  createdAt: Date;
}

/** One device's Web Push subscription. */
export interface PushSubscriptionDoc {
  _id: ObjectId;
  userId: ObjectId;
  endpoint: string;
  keys: { p256dh: string; auth: string };
  createdAt: Date;
}

/** "Report a problem" / "Send an idea", from Settings → Support. */
export interface FeedbackDoc {
  _id: ObjectId;
  userId: ObjectId;
  kind: FeedbackKind;
  message: string;
  userAgent?: string;
  createdAt: Date;
}

/** A kind word one person wrote for another; shown once the recipient approves it. */
export interface KindWordDoc {
  _id: ObjectId;
  toId: ObjectId;
  fromId: ObjectId;
  text: string;
  status: KindWordStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface AchievementDoc {
  _id: ObjectId;
  authorId: ObjectId;
  title: string;
  description?: string;
  date?: Date;
  icon?: string;
  createdAt: Date;
}

export interface PostDoc {
  _id: ObjectId;
  authorId: ObjectId;
  caption?: string;
  /** The cover — always media[0] when media is present. Kept as its own
   *  field so grids, boards and older posts need nothing else. */
  mediaUrl: string;
  mediaType: MediaType;
  /** Every item in order, 1–10. Absent on posts from before carousels. */
  media?: MediaItem[];
  /** Older posts: a pasted Spotify link. */
  songUrl?: string;
  /** A song from the catalogue, chosen in the music picker. */
  song?: Song;
  overlays?: MediaOverlay[];
  tags: string[];
  /** Public by design. */
  likeCount: number;
  repostCount: number;
  commentCount: number;
  createdAt: Date;
}

export interface StoryDoc {
  _id: ObjectId;
  authorId: ObjectId;
  mediaUrl: string;
  mediaType: MediaType;
  song?: Song;
  songStartSec?: number;
  overlays?: MediaOverlay[];
  createdAt: Date;
  /** A TTL index on this field makes Mongo delete the row itself. */
  expiresAt: Date;
}

export interface BoardDoc {
  _id: ObjectId;
  ownerId: ObjectId;
  title: string;
  coverUrl?: string;
  postCount: number;
  createdAt: Date;
}

export interface BoardPostDoc {
  _id: ObjectId;
  boardId: ObjectId;
  postId: ObjectId;
  ownerId: ObjectId;
  addedAt: Date;
}

export interface FollowDoc {
  _id: ObjectId;
  followerId: ObjectId;
  followingId: ObjectId;
  createdAt: Date;
}

export interface LikeDoc {
  _id: ObjectId;
  userId: ObjectId;
  postId: ObjectId;
  createdAt: Date;
}

export interface RepostDoc {
  _id: ObjectId;
  userId: ObjectId;
  postId: ObjectId;
  /** Optional quote text when someone adds their own words. */
  caption?: string;
  createdAt: Date;
}

export interface CommentDoc {
  _id: ObjectId;
  postId: ObjectId;
  authorId: ObjectId;
  /** Denormalised so comment moderation needs no lookup on the post. */
  postAuthorId: ObjectId;
  content: string;
  createdAt: Date;
}

/**
 * Participants are embedded rather than kept in a join collection. That is what
 * makes the DM authorisation check a single indexed predicate —
 * `{ _id: convId, participantIds: viewerId }` — instead of a lookup, which
 * matters because it is the check that protects every message in the app.
 */
export interface ConversationDoc {
  _id: ObjectId;
  participantIds: ObjectId[];
  /** Sorted ids joined with ':'. Unique, so a 1:1 thread cannot be duplicated. */
  participantKey: string;
  lastMessageAt: Date;
  createdAt: Date;
  /** The chat's chosen look; absent means the app's own mode. */
  vibe?: VibeId;
}

export interface MessageDoc {
  _id: ObjectId;
  conversationId: ObjectId;
  senderId: ObjectId;
  content?: string;
  mediaUrl?: string;
  /** From the stored file's sniffed bytes, never the client's claim. */
  mediaType?: MediaType;
  /** A call log line ("Voice call · 2:31", "Missed video call"). */
  call?: { media: 'audio' | 'video'; status: 'missed' | 'declined' | 'ended'; durationSec?: number };
  /** A thread event, e.g. someone changed the vibe. */
  event?: { type: 'vibe'; vibe: VibeId };
  createdAt: Date;
  readAt?: Date;
  /**
   * Set when the sender unsends it. The text and media are removed at that
   * moment; the empty shell stays only so the change reaches the other
   * person's open thread live (the stream relays updates, not deletes).
   */
  unsentAt?: Date;
  /** Who double-tapped it with a heart (at most the two participants). */
  hearts?: ObjectId[];
  /** A reply to a story: which one, so the thread can show it. */
  story?: { storyId: ObjectId; authorId: ObjectId; mediaUrl: string; mediaType: MediaType };
}

/**
 * One WebRTC signalling message between two people in a call. Short-lived:
 * a TTL index removes it two minutes after it was sent.
 */
export interface CallSignalDoc {
  _id: ObjectId;
  callId: string;
  conversationId: ObjectId;
  fromId: ObjectId;
  toId: ObjectId;
  kind: CallSignalKind;
  media: 'audio' | 'video';
  /** SDP or an ICE candidate, JSON-encoded. */
  payload?: string;
  /** The caller as the callee should see them on the ringing screen. */
  from: { username: string; displayName: string; avatarUrl: string | null };
  createdAt: Date;
  expiresAt: Date;
}

/** One piece of a large upload, held until the pieces are joined (TTL 1h). */
export interface UploadChunkDoc {
  _id: ObjectId;
  uploadId: string;
  ownerId: ObjectId;
  index: number;
  data: import('mongodb').Binary;
  createdAt: Date;
  expiresAt: Date;
}

export interface ReportDoc {
  _id: ObjectId;
  reporterId: ObjectId;
  reportedUserId?: ObjectId;
  reportedPostId?: ObjectId;
  reason: string;
  status: ReportStatus;
  createdAt: Date;
  reviewedAt?: Date;
  reviewedBy?: ObjectId;
}

export interface BlockDoc {
  _id: ObjectId;
  blockerId: ObjectId;
  blockedId: ObjectId;
  createdAt: Date;
}

/**
 * ===========================================================================
 * Auth and infrastructure
 *
 * Kindly stores its own credentials rather than using an Auth.js database
 * adapter: the Credentials provider requires JWT sessions, so the adapter's
 * session/account collections would sit unused and invite confusion.
 * ===========================================================================
 */

export interface UserDoc {
  _id: ObjectId;
  email: string;
  emailLower: string;
  passwordHash: string;
  /** Null until the verification link is followed. */
  emailVerified: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type EmailTokenType = 'verify' | 'reset';

export interface EmailTokenDoc {
  _id: ObjectId;
  userId: ObjectId;
  /** SHA-256 of the token. The raw value only ever exists in the email. */
  tokenHash: string;
  type: EmailTokenType;
  expiresAt: Date;
  createdAt: Date;
}

/**
 * Sliding-window rate limiting. Kept in Mongo rather than memory because
 * serverless instances are not shared, so an in-process counter would reset
 * on every cold start and enforce nothing.
 */
export interface RateLimitDoc {
  _id: string;
  count: number;
  windowStart: Date;
  expiresAt: Date;
}
