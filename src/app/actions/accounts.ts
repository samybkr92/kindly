'use server';

import { ObjectId } from 'mongodb';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { signOut } from '@/auth';
import { LOCALE_COOKIE } from '@/lib/i18n';
import { getLocale } from '@/lib/db/repositories/settings';
import { getSessionUserId } from '@/lib/auth/session';
import {
  activateSessionToken, clearSession, currentSessionToken, forgetAccount, forgetAllAccounts, saveAccount,
  savedAccountIds, validSavedToken, saveCurrentAccountWithFreshToken,
} from '@/lib/auth/accounts';

/**
 * Several accounts on one device (see lib/auth/accounts). These redirect, so
 * they are not wrapped in guarded() — a redirect is thrown, and guarded would
 * swallow it.
 */

const ID = /^[a-f0-9]{24}$/;

/** Each account keeps its own language: switching to one brings it along. */
async function carryLanguageOf(id: string): Promise<void> {
  const locale = await getLocale(new ObjectId(id)).catch(() => null);
  if (locale) cookies().set(LOCALE_COOKIE, locale, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' });
}

/** Keeps the current account one tap away, and opens sign-in for another. */
export async function addAccountAction(): Promise<void> {
  const me = await getSessionUserId();
  if (me) {
    // Store a freshly-encoded token so it can always be decoded on switch —
    // bypassing stale token / AUTH_SECRET mismatch issues.
    await saveCurrentAccountWithFreshToken(me.toHexString());
  }
  clearSession();
  // The next account brings its own language after it signs in.
  cookies().delete(LOCALE_COOKIE);
  redirect('/login?add=1');
}

export async function switchAccountAction(id: string): Promise<{ error: string } | void> {
  if (!ID.test(id)) return { error: 'Account not found.' };
  const target = await validSavedToken(id);
  if (!target) {
    forgetAccount(id);
    return { error: 'That sign-in has expired. Log in to it again.' };
  }
  const me = await getSessionUserId();
  const token = currentSessionToken();
  if (me && token && me.toHexString() !== id) saveAccount(me.toHexString(), token);
  forgetAccount(id);
  activateSessionToken(target);
  await carryLanguageOf(id);
  redirect('/feed');
}

/** Logs out of this account; with another saved here, carries on as that one. */
export async function logOutAction(): Promise<void> {
  for (const id of savedAccountIds()) {
    const token = await validSavedToken(id);
    forgetAccount(id);
    if (token) {
      activateSessionToken(token);
      await carryLanguageOf(id);
      redirect('/feed');
    }
  }
  await signOut({ redirectTo: '/login' });
}

export async function logOutAllAction(): Promise<void> {
  forgetAllAccounts();
  await signOut({ redirectTo: '/login' });
}

/** Removes a saved account from this device (the login screen's "remove"). */
export async function forgetSavedAccountAction(id: string): Promise<void> {
  if (ID.test(id)) forgetAccount(id);
}
