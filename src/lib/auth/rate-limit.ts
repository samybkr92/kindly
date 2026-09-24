import 'server-only';
import { rateLimits } from '@/lib/db/collections';
import { AuthzError } from './guards';

/**
 * Sliding-window rate limiting, stored in Mongo.
 *
 * It has to be in the database rather than in memory: serverless instances do
 * not share state, so an in-process counter resets on every cold start and
 * enforces nothing. A TTL index sweeps expired windows.
 */

export const LIMITS = {
  signup:  { max: 5,   windowMs: 60 * 60 * 1000 },
  login:   { max: 10,  windowMs: 15 * 60 * 1000 },
  message: { max: 60,  windowMs: 60 * 1000 },
  post:    { max: 20,  windowMs: 60 * 60 * 1000 },
  comment: { max: 30,  windowMs: 10 * 60 * 1000 },
  // A post carries up to 10 files, so this allows a dozen full carousels.
  upload:  { max: 120, windowMs: 60 * 60 * 1000 },
  report:  { max: 10,  windowMs: 60 * 60 * 1000 },
  // Call signalling: ICE candidates arrive in bursts of dozens per call.
  signal:  { max: 400, windowMs: 60 * 1000 },
  // Kind words and notes: generous for people, useless for a spammer.
  kindword: { max: 20, windowMs: 60 * 60 * 1000 },
  note:    { max: 30, windowMs: 60 * 60 * 1000 },
  feedback: { max: 8, windowMs: 60 * 60 * 1000 },
  password: { max: 8, windowMs: 60 * 60 * 1000 },
  pushTest: { max: 10, windowMs: 60 * 60 * 1000 },
  export:  { max: 5,  windowMs: 60 * 60 * 1000 },
  // The music picker searches as you type (debounced).
  music:   { max: 90, windowMs: 60 * 1000 },
} as const;

export type LimitName = keyof typeof LIMITS;

/**
 * Consumes one unit against `${name}:${subject}`. Throws 429 when exhausted.
 * `subject` is a user id where there is a session, otherwise a client IP.
 */
export async function consumeRateLimit(name: LimitName, subject: string): Promise<void> {
  const { max, windowMs } = LIMITS[name];
  const col = await rateLimits();
  const now = new Date();
  const key = `${name}:${subject}`;

  const existing = await col.findOne({ _id: key });

  if (!existing || now.getTime() - existing.windowStart.getTime() >= windowMs) {
    await col.updateOne(
      { _id: key },
      {
        $set: {
          count: 1,
          windowStart: now,
          expiresAt: new Date(now.getTime() + windowMs),
        },
      },
      { upsert: true }
    );
    return;
  }

  if (existing.count >= max) {
    const retryInSec = Math.ceil(
      (existing.windowStart.getTime() + windowMs - now.getTime()) / 1000
    );
    throw new AuthzError(
      `Too many attempts. Try again in ${retryInSec > 60 ? `${Math.ceil(retryInSec / 60)} minutes` : `${retryInSec} seconds`}.`,
      429
    );
  }

  await col.updateOne({ _id: key }, { $inc: { count: 1 } });
}

/** Best-effort client IP from the proxy headers Vercel sets. */
export function clientIp(headers: Headers): string {
  return (
    headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    headers.get('x-real-ip') ??
    'unknown'
  );
}
