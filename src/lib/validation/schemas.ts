import { z } from 'zod';

/**
 * Shared Zod schemas. Every rule here mirrors a JSON Schema validator in
 * src/lib/db/bootstrap.ts, so the client, the server action and the database
 * agree on the same limits.
 *
 * Note the change in weight since the Postgres design: with no RLS, validation
 * is one of only two things the database still enforces on its own (the other
 * being unique indexes). These schemas run first for a good error message; the
 * validator is what actually holds.
 */

// ---------------------------------------------------------------------------
// Limits — single source of truth, re-exported for UI counters.
// ---------------------------------------------------------------------------
export const LIMITS = {
  username: { min: 3, max: 24 },
  displayName: { min: 1, max: 40 },
  bio: 300,
  pronouns: 24,
  location: 60,
  profileTags: 12,
  postCaption: 2200,
  postTags: 10,
  comment: 1000,
  repostCaption: 600,
  message: 4000,
  achievementTitle: 100,
  achievementDescription: 500,
  boardTitle: 60,
  reportReason: 1000,
  imageBytes: 10 * 1024 * 1024, // 10MB — matches the image buckets
  videoBytes: 50 * 1024 * 1024, // 50MB — matches the video buckets
  videoSeconds: 90,
} as const;

export const IMAGE_MIME = ['image/jpeg', 'image/png', 'image/webp'] as const;

/** Chat "vibes": a per-conversation look either participant can pick. */
export const VIBE_IDS = [
  'default', 'midnight', 'sunset', 'ocean', 'forest', 'rose', 'aurora', 'mono', 'paper', 'glass',
  'lavender', 'noir',
] as const;
export type VibeId = (typeof VIBE_IDS)[number];

/**
 * "Open to": what someone would love to be asked about. LinkedIn's "open to
 * work", pointed at a life instead of a career.
 */
export const OPEN_TO = [
  'coffee', 'collabs', 'language', 'teaching', 'learning',
  'jams', 'study', 'friends', 'commissions', 'meetups',
] as const;
export type OpenTo = (typeof OPEN_TO)[number];
export const OPEN_TO_MAX = 5;

/** Kind words: short notes friends leave on each other's profiles. */
export const KIND_WORD_MAX = 280;
export const KIND_WORD_STATUS = ['pending', 'shown', 'hidden'] as const;
export type KindWordStatus = (typeof KIND_WORD_STATUS)[number];

/** Who may start a conversation with you, and who may comment on your posts. */
export const MESSAGE_PERMISSION = ['everyone', 'following'] as const;
export type MessagePermission = (typeof MESSAGE_PERMISSION)[number];
export const COMMENT_PERMISSION = ['everyone', 'followers', 'off'] as const;
export type CommentPermission = (typeof COMMENT_PERMISSION)[number];

/** What can notify you (push and the Activity dot). All on by default. */
export const NOTIFY_KINDS = ['messages', 'calls', 'follows', 'likes', 'comments', 'kindWords'] as const;
export type NotifyKind = (typeof NOTIFY_KINDS)[number];

export const LOCALES = ['en', 'fr'] as const;
export type Locale = (typeof LOCALES)[number];

export const FEEDBACK_KINDS = ['bug', 'idea', 'help', 'other'] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];
export const FEEDBACK_MAX = 2000;

/** Notes: a one-line thought shown over your photo in the inbox for a day. */
export const NOTE_MAX = 60;
export const PINNED_MAX = 3;

export const CALL_MEDIA = ['audio', 'video'] as const;
export const CALL_STATUS = ['missed', 'declined', 'ended'] as const;
// `typing` rides the same live channel: it is ephemeral, per-conversation and
// addressed to the other participant, exactly like a call signal.
export const CALL_SIGNALS = ['ring', 'accept', 'decline', 'busy', 'offer', 'answer', 'ice', 'end', 'typing'] as const;
export type CallSignalKind = (typeof CALL_SIGNALS)[number];
export const VIDEO_MIME = ['video/mp4', 'video/webm', 'video/quicktime'] as const;

// Dark first: it is the default, so it is the first thing offered.
export const THEME_PRESETS = ['dark', 'beige', 'grey'] as const;
export type ThemePreset = (typeof THEME_PRESETS)[number];

/**
 * Where each retired preset lands. Used by the bootstrap migration and by
 * every read, so a profile written before the switch still renders in a real
 * theme instead of falling through to unstyled defaults.
 */
export const LEGACY_THEMES: Record<string, ThemePreset> = {
  minimal: 'grey',
  warm: 'beige',
  pastel: 'beige',
  retro: 'beige',
};

export function normalizeTheme(value: string | null | undefined): ThemePreset {
  if ((THEME_PRESETS as readonly string[]).includes(value ?? '')) return value as ThemePreset;
  return LEGACY_THEMES[value ?? ''] ?? 'dark';
}

/**
 * Names that would collide with routes or impersonate the app itself.
 */
const RESERVED_USERNAMES = new Set([
  'admin', 'about', 'api', 'auth', 'login', 'logout', 'signup', 'settings',
  'explore', 'feed', 'search', 'support', 'help', 'privacy', 'terms',
  'kindly', 'official', 'root', 'me', 'new', 'edit', 'report', 'moderation',
]);

// ---------------------------------------------------------------------------
// Primitives
// ---------------------------------------------------------------------------
export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(LIMITS.username.min, `At least ${LIMITS.username.min} characters.`)
  .max(LIMITS.username.max, `At most ${LIMITS.username.max} characters.`)
  .regex(/^[a-z0-9_]+$/, 'Lowercase letters, numbers and underscores only.')
  .refine((v) => !RESERVED_USERNAMES.has(v), 'That username is reserved.');

export const tagSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1)
  .max(24)
  .regex(/^[a-z0-9][a-z0-9-]*$/, 'Tags use lowercase letters, numbers and hyphens.');

/** Mongo ObjectId as it arrives from a form or URL: 24 hex characters. */
export const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'Not a valid id.');

/**
 * A media URL as this app produces them.
 *
 * Media is stored in GridFS and served from a same-origin path, so
 * `z.string().url()` is wrong here — it rejects "/api/media/<id>" outright.
 * Absolute https URLs stay allowed so moving to an object store later needs no
 * schema change.
 */
export const mediaUrlSchema = z
  .string()
  .trim()
  .refine(
    (v) => /^\/api\/media\/[0-9a-fA-F]{24}$/.test(v) || /^https:\/\/\S+$/.test(v),
    'That image could not be attached. Try uploading it again.'
  );

export const accentColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Use a hex colour like #E8734A.');

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------
export const profileCreateSchema = z.object({
  username: usernameSchema,
  displayName: z.string().trim().min(LIMITS.displayName.min).max(LIMITS.displayName.max),
  bio: z.string().trim().max(LIMITS.bio).optional().or(z.literal('')),
  themePreset: z.enum(THEME_PRESETS).default('dark'),
  accentColor: accentColorSchema.optional().nullable(),
  pronouns: z.string().trim().max(LIMITS.pronouns).optional().or(z.literal('')),
  location: z.string().trim().max(LIMITS.location).optional().or(z.literal('')),
  tags: z.array(tagSchema).max(LIMITS.profileTags).default([]),
});

/**
 * Note what is NOT here: isAdmin and every denormalised counter. Omitting them
 * means a hostile payload is stripped at parse time; stripImmutable() in
 * guards.ts strips them again on the object that reaches $set, because with no
 * RLS this is the only thing standing between a crafted request and a
 * self-granted admin flag.
 *
 * There is also no showLikeCounts toggle. Likes and reposts are public in
 * Kindly, so there is nothing to opt into.
 */
export const profileUpdateSchema = profileCreateSchema.partial();

// ---------------------------------------------------------------------------
// Posts, achievements, boards
// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// About sections
//
// LinkedIn's profile structure, pointed at a person rather than a résumé: what
// you do for the love of it, what you can do, how you talk, what you are into
// right now. Every list is capped, so a profile stays one small document read
// in one query, and nobody can use a profile as free storage.
// ---------------------------------------------------------------------------
export const HOBBY_LEVELS = ['curious', 'learning', 'regular', 'obsessed'] as const;
export const LANGUAGE_LEVELS = ['basic', 'conversational', 'fluent', 'native'] as const;
export const CURRENTLY_KINDS = [
  'reading', 'listening', 'watching', 'making', 'learning', 'playing',
] as const;
export const FAVORITE_KINDS = [
  'book', 'film', 'album', 'artist', 'food', 'place', 'game',
] as const;
export const PLACE_KINDS = ['home', 'lived', 'visited', 'dream'] as const;

export const ABOUT_LIMITS = {
  hobbies: 20,
  skills: 20,
  languages: 10,
  currently: 6,
  favorites: 20,
  places: 20,
  links: 6,
} as const;

const line = (max: number) =>
  z.string().trim().min(1, 'This can’t be empty.').max(max, `At most ${max} characters.`);

/** Keeps the first of any case-insensitive duplicates. */
function uniqueBy<T>(key: (item: T) => string) {
  return (items: T[]) => {
    const seen = new Set<string>();
    return items.filter((item) => {
      const k = key(item).toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  };
}

/** Blank means "not set", so an empty year box is not a validation error. */
const optionalYear = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? undefined : v),
  z.coerce
    .number()
    .int('Use a whole year.')
    .min(1900, 'Pick a real year.')
    .refine((y) => y <= new Date().getFullYear(), 'That year hasn’t happened yet.')
    .optional()
);

/**
 * Links are the one field here that other people click, so they get the
 * strictest check: https only (no javascript:, data:, or plain http), no
 * credentials embedded in the URL, and a real hostname.
 */
const httpsUrl = z
  .string()
  .trim()
  .max(200, 'That link is too long.')
  .refine((v) => {
    try {
      const u = new URL(v);
      return u.protocol === 'https:' && !u.username && !u.password && u.hostname.includes('.');
    } catch {
      return false;
    }
  }, 'Use a full link starting with https://');

export const hobbySchema = z.object({
  name: line(40),
  level: z.enum(HOBBY_LEVELS),
  since: optionalYear,
});

export const languageSchema = z.object({
  name: line(30),
  level: z.enum(LANGUAGE_LEVELS),
});

export const currentlySchema = z.object({
  kind: z.enum(CURRENTLY_KINDS),
  value: line(80),
});

export const favoriteSchema = z.object({
  kind: z.enum(FAVORITE_KINDS),
  value: line(80),
});

export const placeSchema = z.object({
  name: line(60),
  kind: z.enum(PLACE_KINDS),
});

export const linkSchema = z.object({
  label: line(30),
  url: httpsUrl,
});

const cap = (n: number) => `Up to ${n} — remove one to add another.`;

export const aboutSectionSchemas = {
  hobbies: z
    .array(hobbySchema)
    .max(ABOUT_LIMITS.hobbies, cap(ABOUT_LIMITS.hobbies))
    .transform(uniqueBy((h) => h.name)),
  skills: z
    .array(line(40))
    .max(ABOUT_LIMITS.skills, cap(ABOUT_LIMITS.skills))
    .transform(uniqueBy((s) => s)),
  languages: z
    .array(languageSchema)
    .max(ABOUT_LIMITS.languages, cap(ABOUT_LIMITS.languages))
    .transform(uniqueBy((l) => l.name)),
  currently: z
    .array(currentlySchema)
    .max(ABOUT_LIMITS.currently, cap(ABOUT_LIMITS.currently)),
  favorites: z
    .array(favoriteSchema)
    .max(ABOUT_LIMITS.favorites, cap(ABOUT_LIMITS.favorites))
    .transform(uniqueBy((f) => `${f.kind}:${f.value}`)),
  places: z
    .array(placeSchema)
    .max(ABOUT_LIMITS.places, cap(ABOUT_LIMITS.places))
    .transform(uniqueBy((pl) => `${pl.kind}:${pl.name}`)),
  links: z
    .array(linkSchema)
    .max(ABOUT_LIMITS.links, cap(ABOUT_LIMITS.links))
    .transform(uniqueBy((l) => l.url)),
} as const;

export type AboutSection = keyof typeof aboutSectionSchemas;

/**
 * The allowlist of section names. A section name becomes a field path in the
 * database update, so anything not on this list must never reach it —
 * otherwise "section" is a way to write isAdmin.
 */
export const ABOUT_SECTIONS = Object.keys(aboutSectionSchemas) as AboutSection[];

export const POST_MEDIA_MAX = 10;

export const postMediaSchema = z
  .array(z.object({ url: mediaUrlSchema, type: z.enum(['image', 'video']) }))
  .min(1, 'Add at least one photo or video.')
  .max(POST_MEDIA_MAX, `Up to ${POST_MEDIA_MAX} photos or videos per post.`)
  .refine(
    (items) => new Set(items.map((i) => i.url)).size === items.length,
    'The same file is in this post twice.'
  );

export const postCreateSchema = z.object({
  caption: z.string().trim().max(LIMITS.postCaption).optional().or(z.literal('')),
  media: postMediaSchema,
  songUrl: z
    .string()
    .url()
    .refine(
      (v) => /^https:\/\/open\.spotify\.com\/track\/[A-Za-z0-9]+/.test(v),
      'Paste a Spotify track link.'
    )
    .optional()
    .nullable(),
  tags: z.array(tagSchema).max(LIMITS.postTags).default([]),
});

export const achievementSchema = z.object({
  title: z.string().trim().min(1).max(LIMITS.achievementTitle),
  description: z.string().trim().max(LIMITS.achievementDescription).optional().or(z.literal('')),
  date: z.coerce.date().optional().nullable(),
  icon: z.string().trim().max(40).optional().nullable(),
});

export const boardSchema = z.object({
  title: z.string().trim().min(1).max(LIMITS.boardTitle),
  coverUrl: mediaUrlSchema.optional().nullable(),
});

/**
 * Reposts. New since the original spec — public, like likes, and optionally
 * carrying the reposter's own words.
 */
export const repostSchema = z.object({
  postId: objectIdSchema,
  caption: z.string().trim().max(LIMITS.repostCaption).optional().or(z.literal('')),
});

// ---------------------------------------------------------------------------
// Social
// ---------------------------------------------------------------------------
export const commentSchema = z.object({
  postId: objectIdSchema,
  content: z.string().trim().min(1).max(LIMITS.comment),
});

export const messageSchema = z
  .object({
    conversationId: objectIdSchema,
    content: z.string().trim().max(LIMITS.message).optional(),
    mediaUrl: mediaUrlSchema.optional(),
  })
  .refine((v) => Boolean(v.content?.length) || Boolean(v.mediaUrl), {
    message: 'Write something or attach an image.',
  });

export const reportSchema = z
  .object({
    reportedUserId: objectIdSchema.optional(),
    reportedPostId: objectIdSchema.optional(),
    reason: z.string().trim().min(1).max(LIMITS.reportReason),
  })
  .refine((v) => v.reportedUserId || v.reportedPostId, {
    message: 'A report must name a user or a post.',
  });

// ---------------------------------------------------------------------------
// Uploads
//
// The browser-reported `type` is a hint, not proof — it is attacker-controlled.
// This schema is the fast path; the bucket's allowed_mime_types is the rule
// that actually holds, because Storage sniffs the upload server-side.
// ---------------------------------------------------------------------------
export const imageFileSchema = z
  .custom<File>((f) => typeof File !== 'undefined' && f instanceof File, 'Choose a file.')
  .refine((f) => (IMAGE_MIME as readonly string[]).includes(f.type), 'JPEG, PNG or WebP only.')
  .refine((f) => f.size <= LIMITS.imageBytes, 'Images must be 10MB or smaller.');

export const videoFileSchema = z
  .custom<File>((f) => typeof File !== 'undefined' && f instanceof File, 'Choose a file.')
  .refine((f) => (VIDEO_MIME as readonly string[]).includes(f.type), 'MP4, WebM or MOV only.')
  .refine((f) => f.size <= LIMITS.videoBytes, 'Videos must be 50MB or smaller.');

export type ProfileCreate = z.infer<typeof profileCreateSchema>;
export type ProfileUpdate = z.infer<typeof profileUpdateSchema>;
export type PostCreate = z.infer<typeof postCreateSchema>;
export type RepostCreate = z.infer<typeof repostSchema>;
