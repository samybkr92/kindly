import 'server-only';
import { ObjectId } from 'mongodb';
import { profiles, posts } from '../collections';
import { toPublicProfile, toProfileMini, type ProfileMini, type PublicProfile } from '../dto';
import { AuthzError, assertOwner, isBlockedWith, stripImmutable, visibleAuthorFilter } from '@/lib/auth/guards';
import type { ProfileDoc, ThemePreset } from '../types';
import { ABOUT_SECTIONS, type AboutSection } from '@/lib/validation/schemas';

/**
 * Profiles are public — minus blocks. Every read here takes the viewer so the
 * block filter cannot be forgotten by a caller.
 */

export async function getProfileByUsername(
  username: string,
  viewerId: ObjectId | null
): Promise<PublicProfile | null> {
  const col = await profiles();
  const doc = await col.findOne({ usernameLower: username.toLowerCase() });
  if (!doc) return null;
  // Mirrors profiles_select_public: a blocked pair cannot see each other at all.
  if (await isBlockedWith(viewerId, doc._id)) return null;
  return toPublicProfile(doc);
}

export async function getProfileDoc(
  id: ObjectId,
  viewerId: ObjectId | null
): Promise<ProfileDoc | null> {
  const col = await profiles();
  const doc = await col.findOne({ _id: id });
  if (!doc) return null;
  if (await isBlockedWith(viewerId, doc._id)) return null;
  return doc;
}

/** The viewer's own profile, bypassing the block filter (you cannot block yourself). */
export async function getOwnProfile(userId: ObjectId): Promise<PublicProfile | null> {
  const col = await profiles();
  const doc = await col.findOne({ _id: userId });
  return doc ? toPublicProfile(doc) : null;
}

export async function hasProfile(userId: ObjectId): Promise<boolean> {
  const col = await profiles();
  return Boolean(await col.findOne({ _id: userId }, { projection: { _id: 1 } }));
}

export async function isUsernameAvailable(username: string): Promise<boolean> {
  const col = await profiles();
  const hit = await col.findOne(
    { usernameLower: username.toLowerCase() },
    { projection: { _id: 1 } }
  );
  return !hit;
}

export async function createProfile(
  userId: ObjectId,
  input: {
    username: string;
    displayName: string;
    bio?: string;
    themePreset: ThemePreset;
    accentColor?: string | null;
    tags: string[];
  }
): Promise<PublicProfile> {
  const col = await profiles();
  const now = new Date();

  const doc: ProfileDoc = {
    _id: userId,
    username: input.username,
    usernameLower: input.username.toLowerCase(),
    displayName: input.displayName,
    ...(input.bio ? { bio: input.bio } : {}),
    themePreset: input.themePreset,
    ...(input.accentColor ? { accentColor: input.accentColor } : {}),
    tags: input.tags,
    // Never taken from input. The only way this becomes true is a direct
    // database write by an operator.
    isAdmin: false,
    followerCount: 0,
    followingCount: 0,
    postCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  try {
    await col.insertOne(doc);
  } catch (err) {
    if ((err as { code?: number }).code === 11000) {
      throw new AuthzError('That username is taken.', 409);
    }
    throw err;
  }

  return toPublicProfile(doc);
}

export async function updateProfile(
  userId: ObjectId,
  patch: Record<string, unknown>
): Promise<void> {
  const col = await profiles();

  // Second line of defence after Zod: whatever reaches the update cannot
  // contain isAdmin or a counter. This is the replacement for
  // guard_admin_flag().
  const safe = stripImmutable(patch);
  if (typeof safe.username === 'string') {
    safe.usernameLower = safe.username.toLowerCase();
  }

  // Clearing an optional field means REMOVING it, not setting it to null.
  // The JSON Schema validator types bio/avatarUrl/accentColor as `string`, so
  // `$set: { bio: null }` is rejected outright with a document-validation
  // error — which is what made every profile save with an empty field fail.
  const set: Record<string, unknown> = { updatedAt: new Date() };
  const unset: Record<string, ''> = {};

  for (const [key, value] of Object.entries(safe)) {
    if (value === null || value === undefined || value === '') {
      unset[key] = '';
    } else {
      set[key] = value;
    }
  }

  // Required fields can never be unset, whatever arrives.
  for (const required of ['username', 'usernameLower', 'displayName', 'themePreset']) {
    delete unset[required];
  }

  try {
    const res = await col.updateOne(
      { _id: userId },
      Object.keys(unset).length ? { $set: set, $unset: unset } : { $set: set }
    );
    if (res.matchedCount === 0) throw new AuthzError('Profile not found.', 404);
  } catch (err) {
    if ((err as { code?: number }).code === 11000) {
      throw new AuthzError('That username is taken.', 409);
    }
    throw err;
  }
}

/**
 * Replaces one About section wholesale. The caller has already validated the
 * value against that section's schema.
 *
 * The allowlist check is not redundant with the action's: the section name
 * becomes a field path in $set, so this function must refuse anything that is
 * not a known section even if a future caller forgets to check.
 */
export async function updateProfileSection(
  userId: ObjectId,
  section: AboutSection,
  value: unknown[]
): Promise<void> {
  if (!ABOUT_SECTIONS.includes(section)) {
    throw new AuthzError('Unknown profile section.', 400);
  }
  const col = await profiles();
  const res = await col.updateOne(
    { _id: userId },
    { $set: { [section]: value, updatedAt: new Date() } }
  );
  if (res.matchedCount === 0) throw new AuthzError('Profile not found.', 404);
}

/** Tag/name search for the explore page. Block-filtered. */
export async function searchProfiles(
  query: string,
  viewerId: ObjectId | null,
  limit = 20
): Promise<ProfileMini[]> {
  const col = await profiles();
  const q = query.trim().toLowerCase();
  if (!q) return [];

  // Escaped so a user cannot inject regex metacharacters and force a scan.
  const safe = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const rx = new RegExp(`^${safe}`, 'i');

  const docs = await col
    .find({
      ...(await visibleAuthorFilter(viewerId, '_id')),
      $or: [{ usernameLower: rx }, { displayName: rx }, { tags: q }],
    })
    .limit(limit)
    .toArray();

  return docs.map(toProfileMini);
}

/** Recomputes postCount. Cheap enough at Kindly's scale, and self-healing. */
export async function refreshPostCount(userId: ObjectId): Promise<void> {
  const [pCol, postCol] = await Promise.all([profiles(), posts()]);
  const count = await postCol.countDocuments({ authorId: userId });
  await pCol.updateOne({ _id: userId }, { $set: { postCount: count } });
}

export { assertOwner };
