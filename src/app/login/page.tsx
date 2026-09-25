import Link from 'next/link';
import { KindlyGlyph } from '@/components/Logo';
import { validSavedAccountIds } from '@/lib/auth/accounts';
import { accountMinis } from '@/lib/db/repositories/settings';
import { getT } from '@/lib/i18n/server';
import { Banner } from '@/components/ui/primitives';
import { LoginForm } from './LoginForm';
import { SavedAccounts } from './SavedAccounts';

export const metadata = { title: 'Sign in' };
export const dynamic = 'force-dynamic';

/**
 * Sign in. Accounts already signed in on this device (Settings → Add
 * account) are listed first, one tap to continue, Instagram-style.
 */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: { next?: string; add?: string; deleted?: string };
}) {
  const t = getT();
  const adding = searchParams.add === '1';
  const saved = await accountMinis(await validSavedAccountIds());

  return (
    <main className="k-enter mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-8 px-6 py-16">
      <Link href="/" className="flex items-center gap-2.5">
        <KindlyGlyph size={34} className="text-ink" />
        <span className="font-display text-2xl font-medium tracking-tight text-ink">kindly</span>
      </Link>

      {searchParams.deleted === '1' && <Banner kind="info">{t('login.deleted')}</Banner>}

      {saved.length > 0 && (
        <SavedAccounts
          accounts={saved}
          labels={{ title: t('login.accounts'), continue: t('login.continue'), remove: t('login.remove') }}
        />
      )}

      <div>
        <h1 className="font-display text-2xl text-ink">{adding ? t('login.addTitle') : t('login.welcome')}</h1>
        <p className="mt-1 text-sm text-muted">{adding ? t('login.addSub') : t('login.sub')}</p>
      </div>

      <LoginForm
        next={searchParams.next ?? '/feed'}
        labels={{
          email: t('login.email'),
          password: t('login.password'),
          signIn: t('login.signIn'),
          signingIn: t('login.signingIn'),
        }}
      />

      {/* Always offer the recovery route. If an email provider is not
          configured, that page plainly explains the next step instead of
          hiding recovery altogether and making a forgotten password look
          like a broken sign-in form. */}
      <Link href="/forgot" className="-mt-4 text-sm text-muted underline-offset-2 hover:text-ink hover:underline">
        {t('login.forgot')}
      </Link>

      <p className="text-sm text-muted">
        {t('login.noAccount')}{' '}
        <Link href="/signup" className="text-ink underline">{t('login.create')}</Link>
      </p>
    </main>
  );
}
