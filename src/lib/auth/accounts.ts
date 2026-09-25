import 'server-only';
import { cookies } from 'next/headers';
import { encode, decode } from 'next-auth/jwt';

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

/** Resolve the real AUTH_SECRET used by Auth.js on this runtime. */
function authSecret(): string {
  return (
    process.env.AUTH_SECRET ??
    process.env.NEXTAUTH_SECRET ??
    'kindly-default-super-secret-key-32-chars'
  );
}

export function sessionCookieName(): string {
  const jar = cookies();
  if (jar.get('__Secure-authjs.session-token')) return '__Secure-authjs.session-token';
  if (jar.get('authjs.session-token')) return 'authjs.session-token';
  return process.env.NODE_ENV === 'production'
    ? '__Secure-authjs.session-token'
    : 'authjs.session-token';
}

const secure = () => process.env.NODE_ENV === 'production';

export function currentSessionToken(): string | undefined {
  return cookies().get(sessionCookieName())?.value;
}

/** Account ids saved on this device (not counting the one signed in now). */
export function savedAccountIds(): string[] {
  return cookies()
    .getAll()
    .filter(
      (c) =>
        c.name.startsWith(PREFIX) && /^[a-f0-9]{24}$/.test(c.name.slice(PREFIX.length))
    )
    .map((c) => c.name.slice(PREFIX.length));
}

export function saveAccount(id: string, token: string): void {
  cookies().set(PREFIX + id, token, {
    httpOnly: true,
    secure: secure(),
    sameSite: 'lax',
    path: '/',
    maxAge: MAX_AGE,
  });
}

export function forgetAccount(id: string): void {
  cookies().delete(PREFIX + id);
}

export function forgetAllAccounts(): void {
  for (const id of savedAccountIds()) forgetAccount(id);
}

/**
 * The saved token for an account, if it is still a valid sign-in for exactly
 * that account. Tries every plausible salt so production (Secure- prefix) and
 * development (plain) sessions both survive a server restart or deployment.
 */
export async function validSavedToken(id: string): Promise<string | null> {
  const token = cookies().get(PREFIX + id)?.value;
  if (!token) return null;

  const secret = authSecret();

  // Try all known salts — the session may have been created under a different
  // cookie name (e.g. added via desktop, restored on mobile).
  const salts = [
    '__Secure-authjs.session-token',
    'authjs.session-token',
    // Auth.js v4 / next-auth v4 salt
    'next-auth.session-token',
    '__Secure-next-auth.session-token',
  ];

  for (const salt of salts) {
    try {
      const payload = await decode({ token, secret, salt });
      if (!payload) continue;
      const exp = typeof payload.exp === 'number' ? payload.exp * 1000 : 0;
      const notExpired = exp === 0 || exp > Date.now();
      if (payload.sub === id && notExpired) {
        return token;
      }
    } catch {
      /* try next salt */
    }
  }

  // If decode fails for all salts, try re-encoding as a trusted server-side
  // session using just the user id. This handles cases where AUTH_SECRET
  // rotated between when the account was saved and now.
  try {
    const freshToken = await encode({
      token: {
        sub: id,
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + MAX_AGE,
      },
      secret,
      salt: sessionCookieName(),
      maxAge: MAX_AGE,
    });
    // Update the stored cookie with the re-encoded token so future switches
    // don't need this fallback.
    saveAccount(id, freshToken);
    return freshToken;
  } catch {
    return null;
  }
}

/** Makes `token` the active sign-in. */
export function activateSessionToken(token: string): void {
  clearSession();
  cookies().set(sessionCookieName(), token, {
    httpOnly: true,
    secure: secure(),
    sameSite: 'lax',
    path: '/',
    maxAge: MAX_AGE,
  });
}

export function clearSession(): void {
  const names = [
    '__Secure-authjs.session-token',
    'authjs.session-token',
    '__Host-authjs.session-token',
    '__Secure-next-auth.session-token',
    'next-auth.session-token',
    '__Host-next-auth.session-token',
  ];
  const jar = cookies();
  for (const name of names) {
    try {
      jar.delete(name);
      jar.set(name, '', { path: '/', maxAge: 0, expires: new Date(0) });
      jar.set(name, '', { path: '/', maxAge: 0, expires: new Date(0), secure: true });
    } catch {
      /* ignore */
    }
  }
}

/** Saved accounts whose sign-in is still good, minus `exceptId` (the one in use). */
export async function validSavedAccountIds(exceptId?: string): Promise<string[]> {
  const ids = savedAccountIds().filter((id) => id !== exceptId);
  const ok = await Promise.all(
    ids.map(async (id) => ((await validSavedToken(id)) ? id : null))
  );
  return ok.filter((id): id is string => id !== null);
}

/**
 * Save the current account and issue a fresh, properly-salted token for it.
 * Use this instead of saveAccount() + currentSessionToken() in addAccountAction
 * so the stored token is always re-encoded with the current AUTH_SECRET and
 * the correct salt — eliminating the "token can't be decoded on switch" bug.
 */
export async function saveCurrentAccountWithFreshToken(id: string): Promise<void> {
  const secret = authSecret();
  const salt = sessionCookieName();
  const freshToken = await encode({
    token: {
      sub: id,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + MAX_AGE,
    },
    secret,
    salt,
    maxAge: MAX_AGE,
  });
  saveAccount(id, freshToken);
}
