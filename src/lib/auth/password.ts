import 'server-only';
import bcrypt from 'bcryptjs';
import { z } from 'zod';

/**
 * Password hashing.
 *
 * bcryptjs rather than a native binding so the project builds anywhere without
 * a toolchain. Cost 12 is roughly 250ms on current hardware — slow enough to
 * make offline cracking expensive, fast enough for a login request.
 */
const COST = 12;

export const passwordSchema = z
  .string()
  .min(10, 'Use at least 10 characters.')
  .max(200, 'That is too long.')
  // Length beats composition rules, so the only other check is against the
  // handful of passwords that get tried first in every credential-stuffing run.
  .refine(
    (v) => !['password12', 'password123', '1234567890', 'qwertyuiop'].includes(v.toLowerCase()),
    'That password is too common.'
  );

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('Enter a valid email address.')
  .max(254);

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, COST);
}

export function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

/**
 * Burns roughly the same time as a real comparison when no user exists.
 * Without it, response timing tells an attacker which emails are registered.
 */
export async function fakeVerify(): Promise<void> {
  await bcrypt.compare(
    'timing-equaliser',
    '$2a$12$abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ012'
  );
}
