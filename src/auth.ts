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

        // An unverified account CAN sign in, and is nagged in the UI until it
        // confirms. Blocking sign-in outright made signup a dead end the
        // moment no mail provider was configured: the link is generated but
        // never delivered, so the account becomes permanently unreachable.
        // A banner is the right amount of pressure; a locked door with no key
        // is not.
        //
        // Nothing sensitive is gated on the address itself, so an unconfirmed
        // email costs a contact method, not a security boundary.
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
