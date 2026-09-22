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
export const VIDEO_MIME = ['video/mp4', 'video/webm', 'video/quicktime'] as const;

// Dark first: it is the default, so it is the first thing offered.
export const THEME_PRESETS = ['dark', 'minimal', 'warm', 'pastel', 'retro'] as const;
export type ThemePreset = (typeof THEME_PRESETS)[number];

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
export const postCreateSchema = z.object({
  caption: z.string().trim().max(LIMITS.postCaption).optional().or(z.literal('')),
  mediaUrl: mediaUrlSchema,
  mediaType: z.enum(['image', 'video']),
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
