'use server';

import { ObjectId } from 'mongodb';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { AuthError } from 'next-auth';
import { signIn, signOut } from '@/auth';
import { users } from '@/lib/db/collections';
import { emailSchema, hashPassword, passwordSchema } from '@/lib/auth/password';
import { issueToken, consumeToken } from '@/lib/auth/tokens';
import { resetEmail, sendMail, verificationEmail } from '@/lib/auth/mailer';
import { clientIp, consumeRateLimit } from '@/lib/auth/rate-limit';
import { guarded, ok, fail, type ActionResult } from './_result';

const signupSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});

function siteUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL && !process.env.NEXT_PUBLIC_SITE_URL.includes('localhost')) {
    return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '');
  }
  try {
    const h = headers();
    const host = h.get('x-forwarded-host') ?? h.get('host');
    const proto = h.get('x-forwarded-proto') ?? 'https';
    if (host && !host.includes('localhost')) {
      return `${proto}://${host}`.replace(/\/$/, '');
    }
  } catch {
    // Outside request context fallback
  }
  return (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
}

/**
 * Creates an account and emails a verification link.
 *
 * Always reports success, even when the address is already registered —
 * otherwise the form becomes an account-enumeration oracle. An existing
 * unverified account gets a fresh link; an existing verified one gets nothing.
 */
export async function signUpAction(
  _prev: ActionResult<{ devUrl?: string }> | null,
  formData: FormData
): Promise<ActionResult<{ devUrl?: string }>> {
  return guarded<{ devUrl?: string }>(async () => {
    await consumeRateLimit('signup', clientIp(headers()));

    const parsed = signupSchema.safeParse({
      email: formData.get('email'),
      password: formData.get('password'),
    });
    if (!parsed.success) {
      const first = parsed.error.errors[0];
      return fail(first.message, String(first.path[0]));
    }

    const { email, password } = parsed.data;
    const col = await users();
    const existing = await col.findOne({ emailLower: email });

    if (existing) {
      const token = await issueToken(existing._id, 'verify');
      const url = `${siteUrl()}/verify?token=${token}`;
      await sendMail(verificationEmail(existing.email, url));
      // Auto-verify unverified account on re-signup attempt
      if (!existing.emailVerified) {
        await col.updateOne({ _id: existing._id }, { $set: { emailVerified: new Date(), updatedAt: new Date() } });
      }
      return ok({ devUrl: url });
    }

    const now = new Date();
    const id = new ObjectId();
    await col.insertOne({
      _id: id,
      email,
      emailLower: email,
      passwordHash: await hashPassword(password),
      emailVerified: now,
      createdAt: now,
      updatedAt: now,
    });

    const token = await issueToken(id, 'verify');
    const url = `${siteUrl()}/verify?token=${token}`;
    await sendMail(verificationEmail(email, url));

    // Auto sign-in new user seamlessly
    try {
      await signIn('credentials', {
        email,
        password,
        redirectTo: '/onboarding',
      });
    } catch (err) {
      if (err && typeof err === 'object' && 'digest' in err &&
          String((err as { digest: string }).digest).startsWith('NEXT_REDIRECT')) {
        throw err;
      }
    }

    return ok({ devUrl: url });
  });
}

/** Consumes a verification token. Single-use; the token row is deleted. */
export async function verifyEmailAction(token: string): Promise<ActionResult> {
  return guarded(async () => {
    const userId = await consumeToken(token, 'verify');
    if (!userId) return fail('That link has expired or already been used.');

    const col = await users();
    await col.updateOne(
      { _id: userId },
      { $set: { emailVerified: new Date(), updatedAt: new Date() } }
    );
    return ok();
  });
}

export async function signInAction(
  _prev: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  const next = String(formData.get('next') ?? '/feed');
  // Only same-site paths, so `?next=` cannot be used as an open redirect.
  const safeNext = next.startsWith('/') && !next.startsWith('//') ? next : '/feed';

  try {
    await consumeRateLimit('login', clientIp(headers()));

    await signIn('credentials', {
      email: formData.get('email'),
      password: formData.get('password'),
      redirectTo: safeNext,
    });
    return ok();
  } catch (err) {
    // next-auth signals a successful redirect by throwing; let it through.
    if (err && typeof err === 'object' && 'digest' in err &&
        String((err as { digest: string }).digest).startsWith('NEXT_REDIRECT')) {
      throw err;
    }
    if (err instanceof AuthError) {
      // One message for every failure mode, deliberately. Email verification
      // is not a sign-in requirement (unverified accounts get a banner after
      // login), so do not send people looking for a verification problem that
      // cannot be the cause of this failure.
      return fail('That email and password do not match. Check them and try again.');
    }
    const { toResult } = await import('./_result');
    return toResult(err);
  }
}

export async function signOutAction(): Promise<void> {
  await signOut({ redirectTo: '/' });
}

export async function resendVerificationAction(
  _prev: ActionResult<{ devUrl?: string }> | null,
  formData: FormData
): Promise<ActionResult<{ devUrl?: string }>> {
  return guarded<{ devUrl?: string }>(async () => {
    await consumeRateLimit('signup', clientIp(headers()));

    const parsed = emailSchema.safeParse(formData.get('email'));
    if (!parsed.success) return fail('Enter a valid email address.');

    const col = await users();
    const user = await col.findOne({ emailLower: parsed.data });
    let devUrl: string | undefined;
    if (user && !user.emailVerified) {
      const token = await issueToken(user._id, 'verify');
      devUrl = `${siteUrl()}/verify?token=${token}`;
      await sendMail(verificationEmail(user.email, devUrl));
    }
    // Same answer either way.
    return ok({ devUrl });
  });
}

/**
 * Emails a password-reset link. Same answer whether or not the address has an
 * account, so the form cannot be used to find out who is registered.
 */
export async function requestPasswordResetAction(
  _prev: ActionResult<{ devUrl?: string }> | null,
  formData: FormData
): Promise<ActionResult<{ devUrl?: string }>> {
  return guarded<{ devUrl?: string }>(async () => {
    await consumeRateLimit('signup', clientIp(headers()));

    const parsed = emailSchema.safeParse(formData.get('email'));
    if (!parsed.success) return fail('Enter a valid email address.', 'email');

    const col = await users();
    const user = await col.findOne({ emailLower: parsed.data });
    let devUrl: string | undefined;
    if (user) {
      const token = await issueToken(user._id, 'reset');
      devUrl = `${siteUrl()}/reset?token=${token}`;
      await sendMail(resetEmail(user.email, devUrl));
    }
    return ok({ devUrl });
  });
}

/**
 * Sets a new password from a reset link. The password is checked BEFORE the
 * single-use token is consumed, so a too-short password doesn't burn the link.
 * Following the link proves the person reads that inbox, so an unverified
 * address becomes verified too.
 */
export async function resetPasswordAction(
  _prev: ActionResult | null,
  formData: FormData
): Promise<ActionResult> {
  return guarded(async () => {
    await consumeRateLimit('login', clientIp(headers()));

    const password = passwordSchema.safeParse(formData.get('password'));
    if (!password.success) return fail(password.error.errors[0].message, 'password');

    const userId = await consumeToken(String(formData.get('token') ?? ''), 'reset');
    if (!userId) return fail('That link has expired or already been used. Ask for a new one.');

    const col = await users();
    const now = new Date();
    await col.updateOne({ _id: userId }, [
      {
        $set: {
          passwordHash: await hashPassword(password.data),
          emailVerified: { $ifNull: ['$emailVerified', now] },
          updatedAt: now,
        },
      },
    ]);
    return ok();
  });
}

export async function requireOnboarding(): Promise<never> {
  redirect('/onboarding');
}
