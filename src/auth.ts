import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { ObjectId } from 'mongodb';
import { authConfig } from './auth.config';
import { users } from '@/lib/db/collections';
import { emailSchema, fakeVerify, verifyPassword } from '@/lib/auth/password';

/**
 * Node-runtime Auth.js. Owns the Credentials provider and every database call.
 *
 * Sign-in deliberately returns the same generic failure for "no such account",
 * "wrong password" and "email not verified" — distinguishing them turns the
 * login form into an account-enumeration oracle.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(raw) {
        const parsed = emailSchema.safeParse(raw?.email);
        const password = typeof raw?.password === 'string' ? raw.password : '';
        if (!parsed.success || !password) {
          await fakeVerify();
          return null;
        }

        const col = await users();
        const user = await col.findOne({ emailLower: parsed.data });

        if (!user) {
          // Same work as a real check, so timing does not reveal the miss.
          await fakeVerify();
          return null;
        }

        if (!(await verifyPassword(password, user.passwordHash))) return null;

        // Unverified accounts cannot sign in. The signup route re-sends the
        // link, so this is not a dead end for a legitimate user.
        if (!user.emailVerified) return null;

        return {
          id: user._id.toHexString(),
          email: user.email,
          emailVerified: user.emailVerified,
        };
      },
    }),
  ],
});

/** The signed-in user's id, or null. The single source for every guard. */
export async function currentUserId(): Promise<ObjectId | null> {
  const session = await auth();
  const id = session?.user?.id;
  return id && ObjectId.isValid(id) ? new ObjectId(id) : null;
}
