'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import type { PublicReport } from '@/lib/db/dto';
import { setReportStatusAction } from '@/app/actions/moderation';
import { Button, Card, Empty } from '@/components/ui/primitives';

const ACTIONS = [
  { status: 'reviewed', label: 'Reviewed' },
  { status: 'actioned', label: 'Actioned' },
  { status: 'dismissed', label: 'Dismiss' },
] as const;

export function ReportQueue({ reports }: { reports: PublicReport[] }) {
  const [rows, setRows] = useState(reports);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  if (rows.length === 0) {
    return <Empty title="Queue is clear" body="Nothing waiting for review." />;
  }

  function apply(id: string, status: (typeof ACTIONS)[number]['status']) {
    setPendingId(id);
    startTransition(async () => {
      const res = await setReportStatusAction(id, status);
      if (res.ok) {
        setRows((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
      }
      setPendingId(null);
    });
  }

  return (
    <ul className="flex flex-col gap-3">
      {rows.map((r) => (
        <li key={r.id}>
          <Card className="flex flex-col gap-3 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-display text-sm text-ink">
                  {r.reportedPostId ? 'Post reported' : 'Account reported'}
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  by{' '}
                  {r.reporter ? (
                    <Link href={`/u/${r.reporter.username}`} className="underline">
                      @{r.reporter.username}
                    </Link>
                  ) : (
                    'a deleted account'
                  )}{' '}
                  &middot;{' '}
                  <time dateTime={r.createdAt}>
                    {new Date(r.createdAt).toLocaleString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </time>
                </p>
              </div>
              <span className="shrink-0 rounded-full border border-line px-2.5 py-0.5 text-[11px] capitalize text-muted">
                {r.status}
              </span>
            </div>

            <p className="whitespace-pre-wrap rounded-xl bg-ink/5 p-3 text-sm text-ink">
              {r.reason}
            </p>

            <div className="flex flex-wrap items-center gap-2">
              {r.reportedPostId && (
                <Link href={`/p/${r.reportedPostId}`} target="_blank">
                  <Button variant="ghost" size="sm">
                    View post
                  </Button>
                </Link>
              )}

              {ACTIONS.map((a) => (
                <Button
                  key={a.status}
                  size="sm"
                  variant={a.status === 'actioned' ? 'primary' : 'ghost'}
                  disabled={pendingId === r.id || r.status === a.status}
                  onClick={() => apply(r.id, a.status)}
                >
                  {a.label}
                </Button>
              ))}
            </div>
          </Card>
        </li>
      ))}
    </ul>
  );
}
