'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { signOut } from '@/auth';
import { requireUserId } from '@/lib/auth/guards';
import { consumeRateLimit } from '@/lib/auth/rate-limit';
import { passwordSchema } from '@/lib/auth/password';
import { forgetAccount } from '@/lib/auth/accounts';
import { setNotify, setPause, setPref, setPrivate } from '@/lib/db/repositories/settings';
import { changePassword, deleteAccount, saveFeedback } from '@/lib/db/repositories/account';
import { pushConfigured, removeSubscription, saveSubscription, sendPush } from '@/lib/push/push';
import { getT } from '@/lib/i18n/server';
import {
  COMMENT_PERMISSION, FEEDBACK_KINDS, FEEDBACK_MAX, LOCALES, MESSAGE_PERMISSION, NOTIFY_KINDS,
} from '@/lib/validation/schemas';
import { guarded, ok, fail, type ActionResult } from './_result';

/** Settings that save on the tap. Every value is validated against its enum. */

export async function setPrivateAction(on: boolean): Promise<ActionResult> {
  return guarded(async () => {
    const userId = await requireUserId();
    await setPrivate(userId, Boolean(on));
    revalidatePath('/settings/privacy');
    return ok();
  });
}

export async function setMessagePermissionAction(value: string): Promise<ActionResult> {
  return guarded(async () => {
    const userId = await requireUserId();
    const parsed = z.enum(MESSAGE_PERMISSION).safeParse(value);
    if (!parsed.success) return fail('Pick one of the options.');
    await setPref(userId, 'messages', parsed.data);
    return ok();
  });
}

export async function setCommentPermissionAction(value: string): Promise<ActionResult> {
  return guarded(async () => {
    const userId = await requireUserId();
    const parsed = z.enum(COMMENT_PERMISSION).safeParse(value);
    if (!parsed.success) return fail('Pick one of the options.');
    await setPref(userId, 'comments', parsed.data);
    return ok();
  });
}

export async function setNotifyAction(kind: string, on: boolean): Promise<ActionResult> {
  return guarded(async () => {
    const userId = await requireUserId();
    const parsed = z.enum(NOTIFY_KINDS).safeParse(kind);
    if (!parsed.success) return fail('Unknown notification.');
    await setNotify(userId, parsed.data, Boolean(on));
    return ok();
  });
}

/** Pause all notifications for some hours (1–168), or resume with null. */
export async function pauseNotificationsAction(hours: number | null): Promise<ActionResult<{ until: string | null }>> {
  return guarded<{ until: string | null }>(async () => {
    const userId = await requireUserId();
    if (hours === null) {
      await setPause(userId, null);
      return ok({ until: null });
    }
    const h = z.number().int().min(1).max(168).safeParse(hours);
    if (!h.success) return fail('Pick how long.');
    const until = new Date(Date.now() + h.data * 3600_000);
    await setPause(userId, until);
    return ok({ until: until.toISOString() });
  });
}

export async function setLocaleAction(value: string): Promise<ActionResult> {
  return guarded(async () => {
    const userId = await requireUserId();
    const parsed = z.enum(LOCALES).safeParse(value);
    if (!parsed.success) return fail('Unknown language.');
    await setPref(userId, 'locale', parsed.data);
    cookies().set('k_locale', parsed.data, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' });
    revalidatePath('/', 'layout');
    return ok();
  });
}

const pushSchema = z.object({
  endpoint: z.string().url().startsWith('https://').max(1000),
  keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(8).max(100) }),
});

export async function savePushSubscriptionAction(sub: unknown): Promise<ActionResult> {
  return guarded(async () => {
    const userId = await requireUserId();
    const parsed = pushSchema.safeParse(sub);
    if (!parsed.success) return fail('This device could not be set up for notifications.');
    await saveSubscription(userId, parsed.data);
    return ok();
  });
}

export async function removePushSubscriptionAction(endpoint: string): Promise<ActionResult> {
  return guarded(async () => {
    const userId = await requireUserId();
    if (typeof endpoint !== 'string' || !endpoint.startsWith('https://')) return fail('Unknown device.');
    await removeSubscription(userId, endpoint);
    return ok();
  });
}

/** Sends one notification to every device this account turned them on for. */
export async function sendTestPushAction(): Promise<ActionResult> {
  return guarded(async () => {
    const userId = await requireUserId();
    if (!pushConfigured()) return fail('Notifications are not set up on this server yet.');
    await consumeRateLimit('pushTest', userId.toHexString());
    const t = getT();
    await sendPush(userId, { title: t('notif.testTitle'), body: t('notif.testBody'), url: '/settings/notifications', tag: 'test' });
    return ok();
  });
}

export async function changePasswordAction(current: string, next: string): Promise<ActionResult> {
  return guarded(async () => {
    const userId = await requireUserId();
    await consumeRateLimit('password', userId.toHexString());
    const parsed = passwordSchema.safeParse(next);
    if (!parsed.success) return fail(parsed.error.errors[0].message, 'next');
    if (current === next) return fail('Choose a password you have not used here.', 'next');
    await changePassword(userId, String(current ?? ''), parsed.data);
    return ok();
  });
}

export async function sendFeedbackAction(kind: string, message: string): Promise<ActionResult> {
  return guarded(async () => {
    const userId = await requireUserId();
    await consumeRateLimit('feedback', userId.toHexString());
    const k = z.enum(FEEDBACK_KINDS).safeParse(kind);
    const m = z.string().trim().min(5, 'Tell us a little more.').max(FEEDBACK_MAX).safeParse(message);
    if (!k.success) return fail('Pick what this is about.');
    if (!m.success) return fail(m.error.errors[0].message);
    await saveFeedback(userId, k.data, m.data, headers().get('user-agent'));
    return ok();
  });
}

/**
 * Deletes the account for good. Needs the password and the word DELETE
 * typed out; then signs this device out. Redirects, so not guarded.
 */
export async function deleteAccountAction(password: string, confirm: string): Promise<{ error: string } | void> {
  let userId;
  try {
    userId = await requireUserId();
    await consumeRateLimit('password', userId.toHexString());
    if (String(confirm ?? '').trim().toUpperCase() !== 'DELETE') return { error: 'Type DELETE to confirm.' };
    await deleteAccount(userId, String(password ?? ''));
  } catch (err) {
    return { error: err instanceof Error && 'status' in err ? err.message : 'That did not work. Try again.' };
  }
  forgetAccount(userId.toHexString());
  await signOut({ redirect: false });
  redirect('/login?deleted=1');
}
