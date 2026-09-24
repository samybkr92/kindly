/**
 * Collection names.
 *
 * Deliberately free of `server-only` and of any import that opens a
 * connection, so build scripts and tests can reference the names without
 * pulling in the driver.
 */
export const COLLECTIONS = {
  profiles: 'profiles',
  achievements: 'achievements',
  posts: 'posts',
  stories: 'stories',
  boards: 'boards',
  boardPosts: 'boardPosts',
  follows: 'follows',
  likes: 'likes',
  reposts: 'reposts',
  comments: 'comments',
  conversations: 'conversations',
  messages: 'messages',
  reports: 'reports',
  blocks: 'blocks',
  kindWords: 'kindWords',
  followRequests: 'followRequests',
  // Auth and infrastructure.
  users: 'users',
  emailTokens: 'emailTokens',
  rateLimits: 'rateLimits',
  // Short-lived plumbing: call signalling and chunked uploads (both TTL).
  callSignals: 'callSignals',
  uploadChunks: 'uploadChunks',
  pushSubscriptions: 'pushSubscriptions',
  feedback: 'feedback',
} as const;

export type CollectionName = (typeof COLLECTIONS)[keyof typeof COLLECTIONS];
