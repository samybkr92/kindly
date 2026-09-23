import { redirect } from 'next/navigation';
import { getSessionUserId } from '@/lib/auth/session';
import { getOwnProfile } from '@/lib/db/repositories/profiles';
import { KindlyGlyph } from '@/components/Logo';
import { OnboardingForm } from './OnboardingForm';

export const metadata = { title: 'Set up your profile' };
export const dynamic = 'force-dynamic';

export default async function OnboardingPage() {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login?next=/onboarding');

  // Already onboarded — nothing to do here.
  const existing = await getOwnProfile(userId);
  if (existing) redirect(`/u/${existing.username}`);

  return (
    <main className="k-enter mx-auto flex min-h-dvh max-w-lg flex-col gap-8 px-6 py-12">
      <div className="flex items-center gap-2.5">
        <KindlyGlyph size={30} className="text-ink" />
        <span className="font-display text-xl font-medium tracking-tight text-ink">kindly</span>
      </div>

      <div>
        <h1 className="font-display text-2xl text-ink">Who are you, actually?</h1>
        <p className="mt-1 text-sm text-muted">
          Not your job. The things you make, the things you like, how you see it.
          You can change all of this later.
        </p>
      </div>

      <OnboardingForm />
    </main>
  );
}
