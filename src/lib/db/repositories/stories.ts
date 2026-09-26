import 'server-only';
import { ObjectId } from 'mongodb';
import { profiles, stories } from '../collections';
import { toPublicStory, type PublicStory } from '../dto';
import { AuthzError, assertOwner, blockedIdsFor } from '@/lib/auth/guards';
import type { Song } from '@/lib/music/types';
import type { MediaOverlay } from '@/lib/media/overlays';

/**
 * Stories.
 *
 * Expiry is enforced twice: a TTL index removes the document, and every read
 * below also filters on expiresAt. The filter matters because Mongo's TTL
 * monitor only sweeps about once a minute — without it a story would stay
 * visible for up to a minute past its deadline.
 */

const STORY_LIFETIME_MS = 24 * 60 * 60 * 1000;

export interface StoryRing {
  author: PublicStory['author'];
  stories: PublicStory[];
  latestAt: string;
}

/** Story rings for the people the viewer follows, plus their own. */
export async function getStoryRings(
  viewerId: ObjectId,
  authorIds: ObjectId[]
): Promise<StoryRing[]> {
  const [sCol, pCol] = await Promise.all([stories(), profiles()]);
  const blocked = await blockedIdsFor(viewerId);

  const docs = await sCol
    .find({
      authorId: blocked.length ? { $in: authorIds, $nin: blocked } : { $in: authorIds },
      expiresAt: { $gt: new Date() },
    })
    .sort({ createdAt: 1 })
    .limit(300)
    .toArray();

  if (!docs.length) return [];

  const authors = await pCol
    .find({ _id: { $in: [...new Set(docs.map((d) => d.authorId.toHexString()))].map((h) => new ObjectId(h)) } })
    .toArray();
  const byId = new Map(authors.map((a) => [a._id.toHexString(), a]));

  const rings = new Map<string, StoryRing>();
  for (const d of docs) {
    const author = byId.get(d.authorId.toHexString());
    if (!author) continue;
    const key = d.authorId.toHexString();
    const dto = toPublicStory(d, author);
    const ring = rings.get(key);
    if (ring) {
      ring.stories.push(dto);
      ring.latestAt = dto.createdAt;
    } else {
      rings.set(key, { author: dto.author, stories: [dto], latestAt: dto.createdAt });
    }
  }

  // The viewer's own ring first, then most recently updated.
  const own = viewerId.toHexString();
  return [...rings.entries()]
    .sort(([a], [b]) => (a === own ? -1 : b === own ? 1 : 0))
    .map(([, r]) => r);
}

export async function createStory(
  authorId: ObjectId,
  input: { mediaUrl: string; mediaType: 'image' | 'video'; song?: Song | null; songStartSec?: number; overlays?: MediaOverlay[] }
): Promise<string> {
  const col = await stories();
  const now = new Date();
  const id = new ObjectId();

  await col.insertOne({
    _id: id,
    authorId,
    mediaUrl: input.mediaUrl,
    mediaType: input.mediaType,
    ...(input.song ? { song: input.song } : {}),
    ...(input.song ? { songStartSec: Math.max(0, Math.min(30, Math.floor(input.songStartSec ?? 0))) } : {}),
    ...(input.overlays?.length ? { overlays: input.overlays.slice(0, 12) } : {}),
    createdAt: now,
    expiresAt: new Date(now.getTime() + STORY_LIFETIME_MS),
  });

  return id.toHexString();
}

export async function deleteStory(storyId: ObjectId, viewerId: ObjectId): Promise<void> {
  const col = await stories();
  const doc = await col.findOne({ _id: storyId });
  if (!doc) throw new AuthzError('Story not found.', 404);
  assertOwner(doc.authorId, viewerId);
  await col.deleteOne({ _id: storyId });

  if (doc.mediaUrl) {
    const { deleteMedia, mediaIdFromUrl } = await import('@/lib/media/storage');
    const fileId = mediaIdFromUrl(doc.mediaUrl);
    if (fileId) await deleteMedia(fileId).catch(() => null);
  }
}

export async function getUserArchivedStories(authorId: ObjectId): Promise<PublicStory[]> {
  const [sCol, pCol] = await Promise.all([stories(), profiles()]);
  const author = await pCol.findOne({ _id: authorId });
  if (!author) return [];

  const docs = await sCol
    .find({ authorId })
    .sort({ createdAt: -1 })
    .limit(100)
    .toArray();

  return docs.map((d) => toPublicStory(d, author));
}
