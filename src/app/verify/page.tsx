import Link from 'next/link';
import { verifyEmailAction } from '@/app/actions/auth';
import { KindlyGlyph } from '@/components/Logo';
import { Banner, Button } from '@/components/ui/primitives';

export const metadata = { title: 'Confirm your email' };
export const dynamic = 'force-dynamic';

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: { token?: string };
}) {
  const token = searchParams.token;
  const result = token ? await verifyEmailAction(token) : null;

  return (
    <main className="k-enter mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-8 px-6 py-16">
      <Link href="/" className="flex items-center gap-2.5">
        <KindlyGlyph size={34} className="text-ink" />
        <span className="font-display text-2xl font-medium tracking-tight text-ink">kindly</span>
      </Link>

      {!token && <Banner kind="error">That link is missing its token.</Banner>}

      {result?.ok && (
        <>
          <Banner kind="success">Email confirmed. You can sign in now.</Banner>
          <Link href="/login"><Button className="w-full">Sign in</Button></Link>
        </>
      )}

      {result && !result.ok && (
        <>
          <Banner kind="error">{result.error}</Banner>
          <Link href="/signup"><Button variant="ghost" className="w-full">Request a new link</Button></Link>
        </>
      )}
    </main>
  );
}
