import { AuthzError } from '@/lib/auth/guards';
import { ZodError } from 'zod';

/**
 * Uniform result shape for server actions.
 *
 * Actions never throw across the RSC boundary: an unhandled throw renders a
 * generic error page and loses the message. They return a discriminated union
 * instead, so forms can show the real reason.
 */
export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string; field?: string };

export function ok(): ActionResult<undefined>;
export function ok<T>(data: T): ActionResult<T>;
export function ok<T>(data?: T): ActionResult<T | undefined> {
  return { ok: true, data };
}

export function fail(error: string, field?: string): ActionResult<never> {
  return { ok: false, error, ...(field ? { field } : {}) };
}

/**
 * Turns an exception into a result. Anything unrecognised is logged and
 * reported generically — internal messages must not reach the browser.
 */
export function toResult(err: unknown): ActionResult<never> {
  if (err instanceof ZodError) {
    const first = err.errors[0];
    return fail(first?.message ?? 'Check the form and try again.', first?.path.join('.'));
  }
  if (err instanceof AuthzError) {
    return fail(err.message);
  }
  console.error('[action]', err);
  return fail('Something went wrong. Please try again.');
}

/** Wraps an action body so every path returns a result instead of throwing. */
export async function guarded<T>(fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await fn();
  } catch (err) {
    return toResult(err);
  }
}
