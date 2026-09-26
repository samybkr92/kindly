import type { Db, IndexSpecification, CreateIndexesOptions } from 'mongodb';
import { COLLECTIONS } from './names';
import {
  ABOUT_LIMITS, CURRENTLY_KINDS, FAVORITE_KINDS, HOBBY_LEVELS, LANGUAGE_LEVELS, LEGACY_THEMES,
  PLACE_KINDS, POST_MEDIA_MAX, THEME_PRESETS, VIBE_IDS, CALL_MEDIA, CALL_STATUS, CALL_SIGNALS,
  KIND_WORD_MAX, KIND_WORD_STATUS, NOTE_MAX, OPEN_TO, OPEN_TO_MAX, PINNED_MAX,
  COMMENT_PERMISSION, FEEDBACK_KINDS, FEEDBACK_MAX, LOCALES, MESSAGE_PERMISSION, NOTIFY_KINDS,
} from '../validation/schemas';

/**
 * Collection setup: indexes and JSON Schema validators.
 *
 * The validators are this design's CHECK constraints. They matter more here
 * than they did in Postgres: with no RLS, the database's only remaining
 * opinion about correctness is the validator, so every length and enum limit
 * that Zod enforces is repeated here where it cannot be bypassed by a bug in
 * a server action.
 *
 * Idempotent — safe to re-run on every deploy.
 */

type IndexDef = { keys: IndexSpecification; options?: CreateIndexesOptions };

export const INDEXES: Record<string, IndexDef[]> = {
  [COLLECTIONS.profiles]: [
    { keys: { usernameLower: 1 }, options: { unique: true, name: 'username_unique' } },
    { keys: { tags: 1 }, options: { name: 'tags' } },
    { keys: { openTo: 1 }, options: { name: 'open_to', sparse: true } },
    { keys: { isPrivate: 1 }, options: { name: 'private', sparse: true } },
  ],
  [COLLECTIONS.achievements]: [
    { keys: { authorId: 1, date: -1 }, options: { name: 'by_author_date' } },
  ],
  [COLLECTIONS.posts]: [
    // Chronological feed pagination. _id breaks ties so a cursor is stable.
    { keys: { createdAt: -1, _id: -1 }, options: { name: 'feed' } },
    { keys: { authorId: 1, createdAt: -1 }, options: { name: 'by_author' } },
    { keys: { tags: 1, createdAt: -1 }, options: { name: 'by_tag' } },
  ],
  [COLLECTIONS.stories]: [
    // TTL: Mongo deletes expired stories itself, roughly once a minute.
    // This replaces the scheduled cleanup job entirely.
    { keys: { expiresAt: 1 }, options: { expireAfterSeconds: 0, name: 'ttl_expires' } },
    { keys: { authorId: 1, createdAt: -1 }, options: { name: 'by_author' } },
  ],
  [COLLECTIONS.boards]: [
    { keys: { ownerId: 1, createdAt: -1 }, options: { name: 'by_owner' } },
  ],
  [COLLECTIONS.boardPosts]: [
    { keys: { boardId: 1, postId: 1 }, options: { unique: true, name: 'board_post_unique' } },
    { keys: { boardId: 1, addedAt: -1 }, options: { name: 'by_board' } },
    { keys: { postId: 1 }, options: { name: 'by_post' } },
  ],
  [COLLECTIONS.follows]: [
    { keys: { followerId: 1, followingId: 1 }, options: { unique: true, name: 'follow_unique' } },
    { keys: { followingId: 1, createdAt: -1 }, options: { name: 'followers_of' } },
  ],
  [COLLECTIONS.likes]: [
    { keys: { userId: 1, postId: 1 }, options: { unique: true, name: 'like_unique' } },
    { keys: { postId: 1, createdAt: -1 }, options: { name: 'by_post' } },
  ],
  [COLLECTIONS.reposts]: [
    { keys: { userId: 1, postId: 1 }, options: { unique: true, name: 'repost_unique' } },
    { keys: { postId: 1 }, options: { name: 'by_post' } },
    { keys: { createdAt: -1, _id: -1 }, options: { name: 'feed' } },
  ],
  [COLLECTIONS.comments]: [
    { keys: { postId: 1, createdAt: 1 }, options: { name: 'by_post' } },
    { keys: { authorId: 1 }, options: { name: 'by_author' } },
    // Activity: comments left on someone's posts, newest first.
    { keys: { postAuthorId: 1, createdAt: -1 }, options: { name: 'activity' } },
  ],
  [COLLECTIONS.conversations]: [
    // Makes a duplicate 1:1 thread impossible at the storage layer, which is
    // what lets startConversation() be a single idempotent upsert.
    { keys: { participantKey: 1 }, options: { unique: true, name: 'participants_unique' } },
    { keys: { participantIds: 1, lastMessageAt: -1 }, options: { name: 'inbox' } },
  ],
  [COLLECTIONS.messages]: [
    { keys: { conversationId: 1, createdAt: -1 }, options: { name: 'thread' } },
    { keys: { conversationId: 1, senderId: 1, readAt: 1 }, options: { name: 'unread' } },
  ],
  [COLLECTIONS.reports]: [
    { keys: { status: 1, createdAt: -1 }, options: { name: 'queue' } },
    { keys: { reporterId: 1, createdAt: -1 }, options: { name: 'by_reporter' } },
  ],
  [COLLECTIONS.blocks]: [
    { keys: { blockerId: 1, blockedId: 1 }, options: { unique: true, name: 'block_unique' } },
    { keys: { blockedId: 1 }, options: { name: 'by_blocked' } },
  ],
  [COLLECTIONS.users]: [
    { keys: { emailLower: 1 }, options: { unique: true, name: 'email_unique' } },
  ],
  [COLLECTIONS.emailTokens]: [
    { keys: { tokenHash: 1 }, options: { unique: true, name: 'token_unique' } },
    { keys: { userId: 1, type: 1 }, options: { name: 'by_user' } },
    // Unused verification links clean themselves up.
    { keys: { expiresAt: 1 }, options: { expireAfterSeconds: 0, name: 'ttl_expires' } },
  ],
  [COLLECTIONS.rateLimits]: [
    { keys: { expiresAt: 1 }, options: { expireAfterSeconds: 0, name: 'ttl_expires' } },
  ],
  [COLLECTIONS.callSignals]: [
    // The per-user stream watches inserts; this serves any catch-up read.
    { keys: { toId: 1, createdAt: 1 }, options: { name: 'inbox' } },
    { keys: { expiresAt: 1 }, options: { expireAfterSeconds: 0, name: 'ttl_expires' } },
  ],
  [COLLECTIONS.kindWords]: [
    // One kind word per writer per person; writing again edits it.
    { keys: { toId: 1, fromId: 1 }, options: { unique: true, name: 'pair_unique' } },
    { keys: { toId: 1, status: 1, updatedAt: -1 }, options: { name: 'for_profile' } },
    { keys: { fromId: 1 }, options: { name: 'by_writer' } },
  ],
  [COLLECTIONS.followRequests]: [
    { keys: { fromId: 1, toId: 1 }, options: { unique: true, name: 'pair_unique' } },
    { keys: { toId: 1, createdAt: -1 }, options: { name: 'inbox' } },
  ],
  [COLLECTIONS.pushSubscriptions]: [
    { keys: { endpoint: 1 }, options: { unique: true, name: 'endpoint_unique' } },
    { keys: { userId: 1 }, options: { name: 'by_user' } },
  ],
  [COLLECTIONS.feedback]: [
    { keys: { createdAt: -1 }, options: { name: 'newest' } },
  ],
  [COLLECTIONS.uploadChunks]: [
    { keys: { uploadId: 1, ownerId: 1, index: 1 }, options: { unique: true, name: 'chunk_unique' } },
    { keys: { expiresAt: 1 }, options: { expireAfterSeconds: 0, name: 'ttl_expires' } },
  ],
};

const objectId = { bsonType: 'objectId' };
const date = { bsonType: 'date' };
const text = (max: number) => ({ bsonType: 'string', minLength: 1, maxLength: max });
const list = (max: number, items: Record<string, unknown>) => ({ bsonType: 'array', maxItems: max, items });
const entry = (required: string[], properties: Record<string, unknown>) => ({
  bsonType: 'object',
  required,
  properties,
});

// A song from the catalogue on a post or story (see lib/music).
const song = entry(['id', 'title', 'artist', 'artwork', 'preview', 'link'], {
  id: { bsonType: 'string', maxLength: 20 },
  title: { bsonType: 'string', maxLength: 200 },
  artist: { bsonType: 'string', maxLength: 200 },
  artwork: { bsonType: 'string', maxLength: 500 },
  preview: { bsonType: 'string', maxLength: 500 },
  link: { bsonType: 'string', maxLength: 500 },
});

export const VALIDATORS: Record<string, Record<string, unknown>> = {
  [COLLECTIONS.profiles]: {
    bsonType: 'object',
    required: ['username', 'usernameLower', 'displayName', 'themePreset', 'tags',
               'isAdmin', 'followerCount', 'followingCount', 'postCount',
               'createdAt', 'updatedAt'],
    properties: {
      username: { bsonType: 'string', pattern: '^[A-Za-z0-9_]{3,24}$' },
      usernameLower: { bsonType: 'string', pattern: '^[a-z0-9_]{3,24}$' },
      displayName: { bsonType: 'string', minLength: 1, maxLength: 40 },
      bio: { bsonType: 'string', maxLength: 300 },
      themePreset: { enum: [...THEME_PRESETS] },
      accentColor: { bsonType: 'string', pattern: '^#[0-9a-fA-F]{6}$' },
      tags: { bsonType: 'array', maxItems: 12, items: { bsonType: 'string', maxLength: 24 } },
      pronouns: { bsonType: 'string', maxLength: 24 },
      activitySeenAt: date,
      location: { bsonType: 'string', maxLength: 60 },
      // About sections. Optional, so profiles created before they existed stay
      // valid; bounded, so a profile cannot become a storage bucket.
      hobbies: list(ABOUT_LIMITS.hobbies, entry(['name', 'level'], {
        name: text(40),
        level: { enum: [...HOBBY_LEVELS] },
        since: { bsonType: ['int', 'long', 'double'], minimum: 1900 },
      })),
      skills: list(ABOUT_LIMITS.skills, text(40)),
      languages: list(ABOUT_LIMITS.languages, entry(['name', 'level'], {
        name: text(30),
        level: { enum: [...LANGUAGE_LEVELS] },
      })),
      currently: list(ABOUT_LIMITS.currently, entry(['kind', 'value'], {
        kind: { enum: [...CURRENTLY_KINDS] },
        value: text(80),
      })),
      favorites: list(ABOUT_LIMITS.favorites, entry(['kind', 'value'], {
        kind: { enum: [...FAVORITE_KINDS] },
        value: text(80),
      })),
      places: list(ABOUT_LIMITS.places, entry(['name', 'kind'], {
        name: text(60),
        kind: { enum: [...PLACE_KINDS] },
      })),
      // https-only is enforced here too, not just in Zod: a link is the one
      // field other people click, so the database refuses anything else.
      links: list(ABOUT_LIMITS.links, entry(['label', 'url'], {
        label: text(30),
        url: { bsonType: 'string', pattern: '^https://', maxLength: 200 },
      })),
      openTo: list(OPEN_TO_MAX, { enum: [...OPEN_TO] }),
      note: entry(['text', 'expiresAt'], { text: text(NOTE_MAX), expiresAt: date }),
      pinnedPostIds: list(PINNED_MAX, objectId),
      isPrivate: { bsonType: 'bool' },
      prefs: {
        bsonType: 'object',
        properties: {
          messages: { enum: [...MESSAGE_PERMISSION] },
          comments: { enum: [...COMMENT_PERMISSION] },
          notify: {
            bsonType: 'object',
            additionalProperties: false,
            properties: Object.fromEntries(NOTIFY_KINDS.map((k) => [k, { bsonType: 'bool' }])),
          },
          notifyPausedUntil: date,
          locale: { enum: [...LOCALES] },
        },
      },
      isAdmin: { bsonType: 'bool' },
      followerCount: { bsonType: 'int', minimum: 0 },
      followingCount: { bsonType: 'int', minimum: 0 },
      postCount: { bsonType: 'int', minimum: 0 },
      createdAt: date, updatedAt: date,
    },
  },
  [COLLECTIONS.achievements]: {
    bsonType: 'object',
    required: ['authorId', 'title', 'createdAt'],
    properties: {
      authorId: objectId,
      title: { bsonType: 'string', minLength: 1, maxLength: 100 },
      description: { bsonType: 'string', maxLength: 500 },
      date: date, icon: { bsonType: 'string', maxLength: 40 }, createdAt: date,
    },
  },
  [COLLECTIONS.posts]: {
    bsonType: 'object',
    required: ['authorId', 'mediaUrl', 'mediaType', 'tags',
               'likeCount', 'repostCount', 'commentCount', 'createdAt'],
    properties: {
      authorId: objectId,
      caption: { bsonType: 'string', maxLength: 2200 },
      mediaUrl: { bsonType: 'string', minLength: 1 },
      mediaType: { enum: ['image', 'video'] },
      media: {
        bsonType: 'array',
        minItems: 1,
        maxItems: POST_MEDIA_MAX,
        items: entry(['url', 'type'], {
          url: { bsonType: 'string', minLength: 1 },
          type: { enum: ['image', 'video'] },
        }),
      },
      songUrl: { bsonType: 'string' },
      song,
      overlays: { bsonType: 'array', maxItems: 12 },
      tags: { bsonType: 'array', maxItems: 10, items: { bsonType: 'string', maxLength: 24 } },
      likeCount: { bsonType: 'int', minimum: 0 },
      repostCount: { bsonType: 'int', minimum: 0 },
      commentCount: { bsonType: 'int', minimum: 0 },
      createdAt: date,
    },
  },
  [COLLECTIONS.stories]: {
    bsonType: 'object',
    required: ['authorId', 'mediaUrl', 'mediaType', 'createdAt', 'expiresAt'],
    properties: {
      authorId: objectId,
      mediaUrl: { bsonType: 'string', minLength: 1 },
      mediaType: { enum: ['image', 'video'] },
      song,
      songStartSec: { bsonType: ['int', 'long', 'double'], minimum: 0, maximum: 30 },
      overlays: { bsonType: 'array', maxItems: 12 },
      createdAt: date, expiresAt: date,
    },
  },
  [COLLECTIONS.boards]: {
    bsonType: 'object',
    required: ['ownerId', 'title', 'postCount', 'createdAt'],
    properties: {
      ownerId: objectId,
      title: { bsonType: 'string', minLength: 1, maxLength: 60 },
      coverUrl: { bsonType: 'string' },
      postCount: { bsonType: 'int', minimum: 0 },
      createdAt: date,
    },
  },
  [COLLECTIONS.boardPosts]: {
    bsonType: 'object',
    required: ['boardId', 'postId', 'ownerId', 'addedAt'],
    properties: { boardId: objectId, postId: objectId, ownerId: objectId, addedAt: date },
  },
  [COLLECTIONS.follows]: {
    bsonType: 'object',
    required: ['followerId', 'followingId', 'createdAt'],
    properties: { followerId: objectId, followingId: objectId, createdAt: date },
  },
  [COLLECTIONS.likes]: {
    bsonType: 'object',
    required: ['userId', 'postId', 'createdAt'],
    properties: { userId: objectId, postId: objectId, createdAt: date },
  },
  [COLLECTIONS.reposts]: {
    bsonType: 'object',
    required: ['userId', 'postId', 'createdAt'],
    properties: {
      userId: objectId, postId: objectId,
      caption: { bsonType: 'string', maxLength: 600 },
      createdAt: date,
    },
  },
  [COLLECTIONS.comments]: {
    bsonType: 'object',
    required: ['postId', 'authorId', 'postAuthorId', 'content', 'createdAt'],
    properties: {
      postId: objectId, authorId: objectId, postAuthorId: objectId,
      content: { bsonType: 'string', minLength: 1, maxLength: 1000 },
      createdAt: date,
    },
  },
  [COLLECTIONS.conversations]: {
    bsonType: 'object',
    required: ['participantIds', 'participantKey', 'lastMessageAt', 'createdAt'],
    properties: {
      participantIds: { bsonType: 'array', minItems: 2, items: objectId },
      participantKey: { bsonType: 'string', minLength: 1 },
      lastMessageAt: date, createdAt: date,
      vibe: { enum: [...VIBE_IDS] },
    },
  },
  [COLLECTIONS.messages]: {
    bsonType: 'object',
    required: ['conversationId', 'senderId', 'createdAt'],
    // A message with neither text nor media is meaningless — unless it was
    // unsent, which empties it on purpose.
    anyOf: [{ required: ['content'] }, { required: ['mediaUrl'] }, { required: ['unsentAt'] }],
    properties: {
      conversationId: objectId, senderId: objectId,
      content: { bsonType: 'string', minLength: 1, maxLength: 4000 },
      mediaUrl: { bsonType: 'string' },
      mediaType: { enum: ['image', 'video'] },
      call: entry(['media', 'status'], {
        media: { enum: [...CALL_MEDIA] },
        status: { enum: [...CALL_STATUS] },
        durationSec: { bsonType: 'int', minimum: 0 },
      }),
      event: entry(['type', 'vibe'], { type: { enum: ['vibe'] }, vibe: { enum: [...VIBE_IDS] } }),
      createdAt: date, readAt: date, unsentAt: date,
      hearts: { bsonType: 'array', maxItems: 2, items: objectId },
      story: entry(['storyId', 'authorId', 'mediaUrl', 'mediaType'], {
        storyId: objectId, authorId: objectId, mediaUrl: { bsonType: 'string' }, mediaType: { enum: ['image', 'video'] },
      }),
    },
  },
  [COLLECTIONS.kindWords]: {
    bsonType: 'object',
    required: ['toId', 'fromId', 'text', 'status', 'createdAt', 'updatedAt'],
    properties: {
      toId: objectId, fromId: objectId,
      text: text(KIND_WORD_MAX),
      status: { enum: [...KIND_WORD_STATUS] },
      createdAt: date, updatedAt: date,
    },
  },
  [COLLECTIONS.followRequests]: {
    bsonType: 'object',
    required: ['fromId', 'toId', 'createdAt'],
    properties: { fromId: objectId, toId: objectId, createdAt: date },
  },
  [COLLECTIONS.pushSubscriptions]: {
    bsonType: 'object',
    required: ['userId', 'endpoint', 'keys', 'createdAt'],
    properties: {
      userId: objectId,
      endpoint: { bsonType: 'string', pattern: '^https://', maxLength: 1000 },
      keys: entry(['p256dh', 'auth'], { p256dh: text(200), auth: text(100) }),
      createdAt: date,
    },
  },
  [COLLECTIONS.feedback]: {
    bsonType: 'object',
    required: ['userId', 'kind', 'message', 'createdAt'],
    properties: {
      userId: objectId,
      kind: { enum: [...FEEDBACK_KINDS] },
      message: text(FEEDBACK_MAX),
      userAgent: { bsonType: 'string', maxLength: 400 },
      createdAt: date,
    },
  },
  [COLLECTIONS.callSignals]: {
    bsonType: 'object',
    required: ['callId', 'conversationId', 'fromId', 'toId', 'kind', 'media', 'from', 'createdAt', 'expiresAt'],
    properties: {
      callId: { bsonType: 'string', minLength: 8, maxLength: 64 },
      conversationId: objectId, fromId: objectId, toId: objectId,
      kind: { enum: [...CALL_SIGNALS] },
      media: { enum: [...CALL_MEDIA] },
      payload: { bsonType: 'string', maxLength: 20000 },
      from: { bsonType: 'object' },
      createdAt: date, expiresAt: date,
    },
  },
  [COLLECTIONS.uploadChunks]: {
    bsonType: 'object',
    required: ['uploadId', 'ownerId', 'index', 'data', 'createdAt', 'expiresAt'],
    properties: {
      uploadId: { bsonType: 'string', pattern: '^[a-f0-9]{24}$' },
      ownerId: objectId,
      index: { bsonType: 'int', minimum: 0, maximum: 31 },
      data: { bsonType: 'binData' },
      createdAt: date, expiresAt: date,
    },
  },
  [COLLECTIONS.reports]: {
    bsonType: 'object',
    required: ['reporterId', 'reason', 'status', 'createdAt'],
    // A report must point at something.
    anyOf: [{ required: ['reportedUserId'] }, { required: ['reportedPostId'] }],
    properties: {
      reporterId: objectId, reportedUserId: objectId, reportedPostId: objectId,
      reason: { bsonType: 'string', minLength: 1, maxLength: 1000 },
      status: { enum: ['pending', 'reviewed', 'actioned', 'dismissed'] },
      createdAt: date, reviewedAt: date, reviewedBy: objectId,
    },
  },
  [COLLECTIONS.blocks]: {
    bsonType: 'object',
    required: ['blockerId', 'blockedId', 'createdAt'],
    properties: { blockerId: objectId, blockedId: objectId, createdAt: date },
  },
  [COLLECTIONS.users]: {
    bsonType: 'object',
    required: ['email', 'emailLower', 'passwordHash', 'createdAt', 'updatedAt'],
    properties: {
      email: { bsonType: 'string', minLength: 3, maxLength: 254 },
      emailLower: { bsonType: 'string', minLength: 3, maxLength: 254 },
      passwordHash: { bsonType: 'string', minLength: 20 },
      emailVerified: { bsonType: ['date', 'null'] },
      createdAt: date, updatedAt: date,
    },
  },
  [COLLECTIONS.emailTokens]: {
    bsonType: 'object',
    required: ['userId', 'tokenHash', 'type', 'expiresAt', 'createdAt'],
    properties: {
      userId: objectId,
      tokenHash: { bsonType: 'string', minLength: 64, maxLength: 64 },
      type: { enum: ['verify', 'reset'] },
      expiresAt: date, createdAt: date,
    },
  },
  [COLLECTIONS.rateLimits]: {
    bsonType: 'object',
    required: ['count', 'windowStart', 'expiresAt'],
    properties: {
      count: { bsonType: 'int', minimum: 0 },
      windowStart: date, expiresAt: date,
    },
  },
};

export async function bootstrap(db: Db, log = console.log): Promise<void> {
  const existing = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name));

  for (const name of Object.values(COLLECTIONS)) {
    const validator = { $jsonSchema: VALIDATORS[name] };

    if (existing.has(name)) {
      await db.command({ collMod: name, validator, validationLevel: 'moderate' });
      log(`  ~ ${name.padEnd(14)} validator updated`);
    } else {
      await db.createCollection(name, { validator, validationLevel: 'moderate' });
      log(`  + ${name.padEnd(14)} created`);
    }

    for (const { keys, options } of INDEXES[name] ?? []) {
      await db.collection(name).createIndex(keys, options);
    }
    log(`    ${''.padEnd(14)} ${(INDEXES[name] ?? []).length} index(es)`);
  }

  // Retired theme presets → their replacements. Runs after the validator
  // change: under validationLevel "moderate" a document that already fails
  // the new schema is not re-checked on update, and the value written is
  // valid anyway. Idempotent — once nothing matches, it is a no-op.
  const profiles = db.collection(COLLECTIONS.profiles);
  for (const [from, to] of Object.entries(LEGACY_THEMES)) {
    const res = await profiles.updateMany({ themePreset: from }, { $set: { themePreset: to } });
    if (res.modifiedCount) log(`  ~ themePreset   ${from} → ${to} (${res.modifiedCount})`);
  }
}
