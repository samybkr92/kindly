import 'server-only';
import webpush from 'web-push';
import type { ObjectId } from 'mongodb';
import { pushSubscriptions } from '@/lib/db/collections';

/**
 * Web Push: notifications on the phone or desktop even when kindly is
 * closed (on iPhone, once it is added to the Home Screen).
 *
 * Each device that turns notifications on stores one subscription. Sending is
 * best-effort: a subscription the push service says is gone (404/410) is
 * deleted; anything else is logged and dropped — a notification is never
 * worth failing the action that caused it.
 */

let ready: boolean | null = null;

function setup(): boolean {
  if (ready !== null) return ready;
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return (ready = false);
  webpush.setVapidDetails(process.env.VAPID_SUBJECT ?? 'https://kindly-social.vercel.app', pub, priv);
  return (ready = true);
}

export function pushConfigured(): boolean {
  return setup();
}

export interface PushPayload {
  title: string;
  body: string;
  /** Where a tap opens. */
  url: string;
  /** Same tag replaces the previous notification (one per thread). */
  tag?: string;
  /** An incoming call: stays until dismissed, vibrates like a ring. */
  call?: boolean;
}

export async function saveSubscription(
  userId: ObjectId,
  sub: { endpoint: string; keys: { p256dh: string; auth: string } }
): Promise<void> {
  const col = await pushSubscriptions();
  // Keyed by endpoint: a device that switches account moves to the new one.
  await col.updateOne(
    { endpoint: sub.endpoint },
    { $set: { userId, keys: sub.keys }, $setOnInsert: { endpoint: sub.endpoint, createdAt: new Date() } },
    { upsert: true }
  );
}

export async function removeSubscription(userId: ObjectId, endpoint: string): Promise<void> {
  const col = await pushSubscriptions();
  await col.deleteOne({ userId, endpoint });
}

export async function removeAllSubscriptions(userId: ObjectId): Promise<void> {
  const col = await pushSubscriptions();
  await col.deleteMany({ userId });
}

/** Sends to every device the person has notifications on. */
export async function sendPush(userId: ObjectId, payload: PushPayload): Promise<void> {
  if (!setup()) return;
  const col = await pushSubscriptions();
  const subs = await col.find({ userId }).toArray();
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify(payload), {
          TTL: payload.call ? 40 : 60 * 60 * 6,
          urgency: payload.call || payload.tag?.startsWith('conv-') ? 'high' : 'normal',
        });
      } catch (err) {
        const code = (err as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await col.deleteOne({ _id: s._id });
        else console.error('[push] send failed', code ?? err);
      }
    })
  );
}
