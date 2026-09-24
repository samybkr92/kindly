import 'server-only';
import { ObjectId } from 'mongodb';
import { follows, profiles, users } from '../collections';
import { approveAllRequests } from './requests';
import { toProfileMini, type ProfileMini } from '../dto';
import {
  NOTIFY_KINDS, type CommentPermission, type Locale, type MessagePermission, type NotifyKind,
} from '@/lib/validation/schemas';

/**
 * The owner's own settings: privacy, who can reach them, notifications and
 * language. Kept on the profile under `prefs` (never part of a public
 * profile) plus `isPrivate`, which is public knowledge by design.
 */

export interface OwnSettings {
  isPrivate: boolean;
  messages: MessagePermission;
  comments: CommentPermission;
  notify: Record<NotifyKind, boolean>;
  /** ISO time notifications are paused until, or null. */
  pausedUntil: string | null;
  locale: Locale;
  email: string;
  emailVerified: boolean;
  createdAt: string;
}

export async function getOwnSettings(userId: ObjectId): Promise<OwnSettings | null> {
  const [pCol, uCol] = await Promise.all([profiles(), users()]);
  const [p, u] = await Promise.all([
    pCol.findOne({ _id: userId }, { projection: { isPrivate: 1, prefs: 1, createdAt: 1 } }),
    uCol.findOne({ _id: userId }, { projection: { email: 1, emailVerified: 1 } }),
  ]);
  if (!p || !u) return null;
  const paused = p.prefs?.notifyPausedUntil;
  return {
    isPrivate: Boolean(p.isPrivate),
    messages: p.prefs?.messages ?? 'everyone',
    comments: p.prefs?.comments ?? 'everyone',
    notify: Object.fromEntries(NOTIFY_KINDS.map((k) => [k, p.prefs?.notify?.[k] !== false])) as Record<NotifyKind, boolean>,
    pausedUntil: paused && paused > new Date() ? paused.toISOString() : null,
    locale: p.prefs?.locale ?? 'en',
    email: u.email,
    emailVerified: Boolean(u.emailVerified),
    createdAt: p.createdAt.toISOString(),
  };
}

/** Private on: new followers must ask. Private off: everyone waiting is let in. */
export async function setPrivate(userId: ObjectId, on: boolean): Promise<void> {
  const col = await profiles();
  await col.updateOne({ _id: userId }, { $set: { isPrivate: on, updatedAt: new Date() } });
  if (!on) await approveAllRequests(userId);
}

export async function setPref(
  userId: ObjectId,
  key: 'messages' | 'comments' | 'locale',
  value: MessagePermission | CommentPermission | Locale
): Promise<void> {
  const col = await profiles();
  await col.updateOne({ _id: userId }, { $set: { [`prefs.${key}`]: value } });
}

export async function setNotify(userId: ObjectId, kind: NotifyKind, on: boolean): Promise<void> {
  const col = await profiles();
  await col.updateOne({ _id: userId }, { $set: { [`prefs.notify.${kind}`]: on } });
}

/** Pause every notification until a time, or resume (null). */
export async function setPause(userId: ObjectId, until: Date | null): Promise<void> {
  const col = await profiles();
  await col.updateOne(
    { _id: userId },
    until ? { $set: { 'prefs.notifyPausedUntil': until } } : { $unset: { 'prefs.notifyPausedUntil': '' } }
  );
}

/** Whether `recipientId` takes messages from `senderId` (their "who can message you"). */
export async function canMessage(senderId: ObjectId, recipientId: ObjectId): Promise<boolean> {
  const pCol = await profiles();
  const r = await pCol.findOne({ _id: recipientId }, { projection: { prefs: 1 } });
  if ((r?.prefs?.messages ?? 'everyone') === 'everyone') return true;
  const fCol = await follows();
  return Boolean(await fCol.findOne({ followerId: recipientId, followingId: senderId }, { projection: { _id: 1 } }));
}

/** Whether a notification of this kind should reach this person right now. */
export async function wantsNotification(userId: ObjectId, kind: NotifyKind): Promise<boolean> {
  const pCol = await profiles();
  const p = await pCol.findOne({ _id: userId }, { projection: { prefs: 1 } });
  if (!p) return false;
  const paused = p.prefs?.notifyPausedUntil;
  if (paused && paused > new Date()) return false;
  return p.prefs?.notify?.[kind] !== false;
}

export async function getLocale(userId: ObjectId): Promise<Locale> {
  const pCol = await profiles();
  const p = await pCol.findOne({ _id: userId }, { projection: { 'prefs.locale': 1 } });
  return p?.prefs?.locale ?? 'en';
}

/** Name and photo for the other accounts saved on this device (Settings → Login). */
export async function accountMinis(ids: string[]): Promise<ProfileMini[]> {
  const oids = ids.filter((id) => ObjectId.isValid(id)).map((id) => new ObjectId(id));
  if (!oids.length) return [];
  const pCol = await profiles();
  const docs = await pCol.find({ _id: { $in: oids } }).toArray();
  const byId = new Map(docs.map((d) => [d._id.toHexString(), toProfileMini(d)]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}
