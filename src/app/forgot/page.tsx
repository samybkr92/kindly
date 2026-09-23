import Link from 'next/link';
import { KindlyGlyph } from '@/components/Logo';
import { emailConfigured } from '@/lib/auth/mailer';
import { Banner } from '@/components/ui/primitives';
import { ForgotForm } from './ForgotForm';

export const metadata = { title: 'Reset password' };

export default function ForgotPage() {
  const on = emailConfigured();
  return (
    <main className="k-enter mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-8 px-6 py-16">
      <Link href="/" className="flex items-center gap-2.5">
        <KindlyGlyph size={34} className="text-ink" />
        <span className="text-2xl font-extrabold tracking-[-0.04em] text-ink">kindly</span>
      </Link>

      <div>
        <h1 className="text-[28px] font-extrabold tracking-[-0.035em] text-ink">Forgot your password?</h1>
        <p className="mt-1 text-sm text-muted">
          Enter your email and we&rsquo;ll send you a link to choose a new one.
        </p>
      </div>

      {on ? (
        <ForgotForm />
      ) : (
        <Banner kind="info">
          Password reset by email isn&rsquo;t switched on yet. Ask the site owner to reset it for you.
        </Banner>
      )}

      <p className="text-sm text-muted">
        Remembered it?{' '}
        <Link href="/login" className="text-ink underline">Sign in</Link>
      </p>
    </main>
  );
}
