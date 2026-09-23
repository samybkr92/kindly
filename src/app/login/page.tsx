import Link from 'next/link';
import { KindlyGlyph } from '@/components/Logo';
import { LoginForm } from './LoginForm';

export const metadata = { title: 'Sign in' };

export default function LoginPage({
  searchParams,
}: {
  searchParams: { next?: string };
}) {
  return (
    <main className="k-enter mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-8 px-6 py-16">
      <Link href="/" className="flex items-center gap-2.5">
        <KindlyGlyph size={34} className="text-ink" />
        <span className="font-display text-2xl font-medium tracking-tight text-ink">kindly</span>
      </Link>

      <div>
        <h1 className="font-display text-2xl text-ink">Welcome back</h1>
        <p className="mt-1 text-sm text-muted">Sign in to pick up where you left off.</p>
      </div>

      <LoginForm next={searchParams.next ?? '/feed'} />

      <p className="text-sm text-muted">
        No account yet?{' '}
        <Link href="/signup" className="text-ink underline">Create one</Link>
      </p>
    </main>
  );
}
