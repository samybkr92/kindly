import type { OpenTo } from '@/lib/validation/schemas';

/**
 * "Open to" in words. Short enough to sit in a line under a bio; each one is
 * an invitation ("ask me about this"), never a status or a job title.
 */
export const OPEN_TO_LABEL: Record<OpenTo, string> = {
  coffee: 'Coffee chats',
  collabs: 'Creative collabs',
  language: 'Language exchange',
  teaching: 'Teaching what I know',
  learning: 'Learning something new',
  jams: 'Jam sessions',
  study: 'Study buddies',
  friends: 'New friends',
  commissions: 'Commissions',
  meetups: 'Meetups & events',
};
