import 'server-only';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { ObjectId } from 'mongodb';
import { emailTokens } from '@/lib/db/collections';
import type { EmailTokenType } from '@/lib/db/types';

/**
 * Email verification and password-reset tokens.
 *
 * Only the SHA-256 hash is stored. The raw token exists in the email and
 * nowhere else, so a dump of the tokens collection cannot be replayed to take
 * over an account. A TTL index expires unused rows.
 */

const TTL_MS = { verify: 24 * 60 * 60 * 1000, reset: 60 * 60 * 1000 } as const;

function hashToken(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

export async function issueToken(userId: ObjectId, type: EmailTokenType): Promise<string> {
  const col = await emailTokens();

  // One live token per purpose, so an old link stops working once a new one is
  // requested.
  await col.deleteMany({ userId, type });

  const raw = randomBytes(32).toString('base64url');
  const now = new Date();
  await col.insertOne({
    _id: new ObjectId(),
    userId,
    tokenHash: hashToken(raw),
    type,
    expiresAt: new Date(now.getTime() + TTL_MS[type]),
    createdAt: now,
  });

  return raw;
}

/** Consumes a token. Returns the user id, or null if it is invalid or expired. */
export async function consumeToken(
  raw: string,
  type: EmailTokenType
): Promise<ObjectId | null> {
  if (!raw || raw.length > 200) return null;

  const col = await emailTokens();
  const candidate = hashToken(raw);
  const doc = await col.findOne({ tokenHash: candidate, type });
  if (!doc) return null;

  // The lookup above already matched on an indexed hash, but comparing the two
  // digests in constant time keeps the verification itself free of a timing
  // side channel.
  const a = Buffer.from(doc.tokenHash, 'hex');
  const b = Buffer.from(candidate, 'hex');
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  if (doc.expiresAt.getTime() <= Date.now()) {
    await col.deleteOne({ _id: doc._id });
    return null;
  }

  // Single use.
  await col.deleteOne({ _id: doc._id });
  return doc.userId;
}
