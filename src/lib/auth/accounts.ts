import 'server-only';
import { cookies } from 'next/headers';
import { decode } from 'next-auth/jwt';

/**
 * More than one account on one device, Instagram-style.
 *
 * Adding an account puts the current sign-in aside in its own httpOnly cookie
 * (k_acct_<id>) — the same encrypted session token Auth.js issued, never the
 * password — and opens sign-in for the next one. Switching swaps the tokens.
 * A saved token is checked (decrypted with AUTH_SECRET, right account, not
 * expired) before it is ever used, and "Log out of all accounts" clears every
 * one of them.
 */

const PREFIX = 'k_acct_';
const MAX_AGE = 30 * 24 * 60 * 60;

export function sessionCookieName(): string {
  const jar = cookies();
  if (jar.get('__Secure-authjs.session-token')) return '__Secure-authjs.session-token';
  if (jar.get('authjs.session-token')) return 'authjs.session-token';
  return process.env.NODE_ENV === 'production' ? '__Secure-authjs.session-token' : 'authjs.session-token';
}

const secure = () => process.env.NODE_ENV === 'production';

export function currentSessionToken(): string | undefined {
  return cookies().get(sessionCookieName())?.value;
}

/** Account ids saved on this device (not counting the one signed in now). */
export function savedAccountIds(): string[] {
  return cookies()
    .getAll()
    .filter((c) => c.name.startsWith(PREFIX) && /^[a-f0-9]{24}$/.test(c.name.slice(PREFIX.length)))
    .map((c) => c.name.slice(PREFIX.length));
}

export function saveAccount(id: string, token: string): void {
  cookies().set(PREFIX + id, token, { httpOnly: true, secure: secure(), sameSite: 'lax', path: '/', maxAge: MAX_AGE });
}

export function forgetAccount(id: string): void {
  cookies().delete(PREFIX + id);
}

export function forgetAllAccounts(): void {
  for (const id of savedAccountIds()) forgetAccount(id);
}

/** The saved token for an account, if it is still a valid sign-in for exactly that account. */
export async function validSavedToken(id: string): Promise<string | null> {
  const token = cookies().get(PREFIX + id)?.value;
  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET ?? 'kindly-default-super-secret-key-32-chars';
  if (!token) return null;
  const salts = [
    sessionCookieName(),
    'authjs.session-token',
    '__Secure-authjs.session-token',
  ];
  for (const salt of new Set(salts)) {
    try {
      const payload = await decode({ token, secret, salt });
      const exp = typeof payload?.exp === 'number' ? payload.exp * 1000 : 0;
      if (payload && payload.sub === id && (exp === 0 || exp > Date.now())) {
        return token;
      }
    } catch {
      /* try next salt candidate */
    }
  }
  return null;
}

/** Makes `token` the active sign-in. */
export function activateSessionToken(token: string): void {
  cookies().set(sessionCookieName(), token, { httpOnly: true, secure: secure(), sameSite: 'lax', path: '/', maxAge: MAX_AGE });
}

export function clearSession(): void {
  cookies().delete(sessionCookieName());
}

/** Saved accounts whose sign-in is still good, minus `exceptId` (the one in use). */
export async function validSavedAccountIds(exceptId?: string): Promise<string[]> {
  const ids = savedAccountIds().filter((id) => id !== exceptId);
  const ok = await Promise.all(ids.map(async (id) => ((await validSavedToken(id)) ? id : null)));
  return ok.filter((id): id is string => id !== null);
}
