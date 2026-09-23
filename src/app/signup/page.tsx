import Link from 'next/link';
import { KindlyGlyph } from '@/components/Logo';
import { emailConfigured } from '@/lib/auth/mailer';
import { SignupForm } from './SignupForm';

export const metadata = { title: 'Create an account' };

export default function SignupPage() {
  return (
    <main className="k-enter mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-8 px-6 py-16">
      <Link href="/" className="flex items-center gap-2.5">
        <KindlyGlyph size={34} className="text-ink" />
        <span className="font-display text-2xl font-medium tracking-tight text-ink">kindly</span>
      </Link>

      <div>
        <h1 className="font-display text-2xl text-ink">Make a profile that&rsquo;s actually you</h1>
        <p className="mt-1 text-sm text-muted">
          Your hobbies, your taste, your outlook. Not your job title.
        </p>
      </div>

      <SignupForm emailOn={emailConfigured()} />

      <p className="text-sm text-muted">
        Already here?{' '}
        <Link href="/login" className="text-ink underline">Sign in</Link>
      </p>

      <p className="text-xs text-muted">
        By creating an account you agree to how we handle your data, described in
        our <Link href="/privacy" className="underline">privacy policy</Link>.
      </p>
    </main>
  );
}
