import { notFound, redirect } from 'next/navigation';
import { getSessionUserId } from '@/lib/auth/session';
import { listReports } from '@/lib/db/repositories/moderation';
import type { ReportStatus } from '@/lib/db/types';
import { ReportQueue } from './ReportQueue';

export const metadata = { title: 'Moderation' };
export const dynamic = 'force-dynamic';

const STATUSES = ['pending', 'reviewed', 'actioned', 'dismissed', 'all'] as const;

/**
 * Internal moderation queue.
 *
 * There is no link to this page anywhere in the UI. listReports() calls
 * assertAdmin(), which throws 404 rather than 403 — a non-admin who guesses the
 * URL learns only that the page does not exist.
 */
export default async function ReportsPage({
  searchParams,
}: {
  searchParams: { status?: string };
}) {
  const userId = await getSessionUserId();
  if (!userId) redirect('/login?next=/admin/reports');

  const raw = searchParams.status ?? 'pending';
  const status = (STATUSES as readonly string[]).includes(raw) ? raw : 'pending';

  let reports;
  try {
    reports = await listReports(userId, status as ReportStatus | 'all');
  } catch {
    notFound();
  }

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6">
      <h1 className="font-display text-xl text-ink">Moderation</h1>
      <p className="mt-1 text-sm text-muted">
        {reports.length} {status === 'all' ? 'total' : status}
      </p>

      <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
        {STATUSES.map((s) => (
          <a
            key={s}
            href={`/admin/reports?status=${s}`}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-xs capitalize ${
              status === s
                ? 'border-accent bg-accent/10 text-ink'
                : 'border-line text-muted hover:text-ink'
            }`}
          >
            {s}
          </a>
        ))}
      </div>

      <div className="mt-5">
        <ReportQueue reports={reports} />
      </div>
    </main>
  );
}
