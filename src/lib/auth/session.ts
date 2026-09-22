import 'server-only';
import { cache } from 'react';
import type { ObjectId } from 'mongodb';
import { currentUserId } from '@/auth';

/**
 * The single seam between Kindly and its auth provider.
 *
 * Everything else asks *this* who the viewer is, so swapping providers touches
 * one file. Memoised per request so a page rendering a feed, a header and a
 * nav badge decodes the session once.
 */
export const getSessionUserId = cache(async (): Promise<ObjectId | null> => {
  return currentUserId();
});
