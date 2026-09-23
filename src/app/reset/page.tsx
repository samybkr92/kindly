import Link from 'next/link';
import { KindlyGlyph } from '@/components/Logo';
import { Banner } from '@/components/ui/primitives';
import { ResetForm } from './ResetForm';

export const metadata = { title: 'Choose a new password' };

export default function ResetPage({ searchParams }: { searchParams: { token?: string } }) {
  const token = searchParams.token ?? '';
  return (
    <main className="k-enter mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-8 px-6 py-16">
      <Link href="/" className="flex items-center gap-2.5">
        <KindlyGlyph size={34} className="text-ink" />
        <span className="text-2xl font-extrabold tracking-[-0.04em] text-ink">kindly</span>
      </Link>

      <div>
        <h1 className="text-[28px] font-extrabold tracking-[-0.035em] text-ink">Choose a new password</h1>
        <p className="mt-1 text-sm text-muted">At least 10 characters. Length beats symbols.</p>
      </div>

      {token ? (
        <ResetForm token={token} />
      ) : (
        <Banner kind="error">
          This page needs the link from your reset email.{' '}
          <Link href="/forgot" className="underline">Ask for a new one</Link>.
        </Banner>
      )}
    </main>
  );
}
