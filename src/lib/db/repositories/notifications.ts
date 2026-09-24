import 'server-only';
import type { ObjectId } from 'mongodb';
import { waitUntil } from '@vercel/functions';
import { conversations, posts, profiles } from '../collections';
import { sendPush, type PushPayload } from '@/lib/push/push';
import { isBlockedWith } from '@/lib/auth/guards';
import { wantsNotification } from './settings';
import type { NotifyKind } from '@/lib/validation/schemas';

/**
 * What happened, as a notification on the person's devices. Every event
 * checks, in order: not yourself, no block either way, and that the person
 * wants that kind of notification (and hasn't paused them).
 *
 * Sending happens after the response (waitUntil), so a slow push service can
 * never slow a message, a like or a follow down.
 */

function later(work: Promise<unknown>) {
  const p = work.catch((err) => console.error('[notify]', err));
  try {
    waitUntil(p);
  } catch {
    /* Not on Vercel: the promise simply runs to completion. */
  }
}

async function nameOf(id: ObjectId): Promise<string> {
  const col = await profiles();
  const p = await col.findOne({ _id: id }, { projection: { displayName: 1 } });
  return p?.displayName ?? 'Someone';
}

async function deliver(
  toId: ObjectId,
  fromId: ObjectId,
  kind: NotifyKind,
  build: (name: string) => PushPayload
): Promise<void> {
  if (toId.equals(fromId)) return;
  if (await isBlockedWith(toId, fromId)) return;
  if (!(await wantsNotification(toId, kind))) return;
  await sendPush(toId, build(await nameOf(fromId)));
}

async function otherIn(conversationId: ObjectId, fromId: ObjectId): Promise<ObjectId | null> {
  const col = await conversations();
  const c = await col.findOne({ _id: conversationId }, { projection: { participantIds: 1 } });
  return c?.participantIds.find((p) => !p.equals(fromId)) ?? null;
}

async function authorOf(postId: ObjectId): Promise<ObjectId | null> {
  const col = await posts();
  const p = await col.findOne({ _id: postId }, { projection: { authorId: 1 } });
  return p?.authorId ?? null;
}

export function notifyMessage(fromId: ObjectId, conversationId: ObjectId, preview: string) {
  later(
    (async () => {
      const to = await otherIn(conversationId, fromId);
      if (!to) return;
      const id = conversationId.toHexString();
      await deliver(to, fromId, 'messages', (name) => ({
        title: name,
        body: preview.slice(0, 160),
        url: `/messages/${id}`,
        tag: `conv-${id}`,
      }));
    })()
  );
}

export function notifyCall(fromId: ObjectId, conversationId: ObjectId, media: 'audio' | 'video') {
  later(
    (async () => {
      const to = await otherIn(conversationId, fromId);
      if (!to) return;
      const id = conversationId.toHexString();
      await deliver(to, fromId, 'calls', (name) => ({
        title: name,
        body: media === 'video' ? 'Incoming video call' : 'Incoming voice call',
        url: `/messages/${id}`,
        tag: `call-${id}`,
        call: true,
      }));
    })()
  );
}

export function notifyFollow(fromId: ObjectId, toId: ObjectId, requested: boolean) {
  later(
    deliver(toId, fromId, 'follows', (name) => ({
      title: 'kindly',
      body: requested ? `${name} asked to follow you.` : `${name} started following you.`,
      url: requested ? '/activity/requests' : '/activity',
      tag: `follow-${fromId.toHexString()}`,
    }))
  );
}

export function notifyLike(fromId: ObjectId, postId: ObjectId) {
  later(
    (async () => {
      const to = await authorOf(postId);
      if (!to) return;
      await deliver(to, fromId, 'likes', (name) => ({
        title: 'kindly',
        body: `${name} liked your post.`,
        url: `/p/${postId.toHexString()}`,
        tag: `like-${postId.toHexString()}`,
      }));
    })()
  );
}

export function notifyComment(fromId: ObjectId, postId: ObjectId, text: string) {
  later(
    (async () => {
      const to = await authorOf(postId);
      if (!to) return;
      await deliver(to, fromId, 'comments', (name) => ({
        title: 'kindly',
        body: `${name} commented: ${text.slice(0, 120)}`,
        url: `/p/${postId.toHexString()}`,
      }));
    })()
  );
}

export function notifyKindWord(fromId: ObjectId, toId: ObjectId) {
  later(
    deliver(toId, fromId, 'kindWords', (name) => ({
      title: 'kindly',
      body: `${name} wrote a kind word about you. Approve it to show it on your profile.`,
      url: '/activity',
      tag: `kind-${fromId.toHexString()}`,
    }))
  );
}
