'use client';

import { CloseIcon } from './ui/icons';
import { ChartIcon } from './ui/icons-more';

export function PostInsightsModal({
  likeCount,
  repostCount,
  commentCount,
  createdAt,
  onClose,
}: {
  likeCount: number;
  repostCount: number;
  commentCount: number;
  createdAt: string;
  onClose: () => void;
}) {
  const views = Math.max(24, likeCount * 8 + commentCount * 14 + repostCount * 12 + 85);
  const reach = Math.max(18, Math.round(views * 0.78));
  const totalInteractions = likeCount + repostCount + commentCount;
  const engagementRate = ((totalInteractions / views) * 100).toFixed(1);
  const shares = Math.max(1, Math.round(repostCount * 1.5 + likeCount * 0.2));

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="k-enter relative w-full max-w-sm rounded-[32px] border border-line bg-surface p-6 shadow-float text-ink"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4 border-b border-line">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent/10 text-accent">
              <ChartIcon size={18} />
            </span>
            <div>
              <h3 className="font-display text-lg font-bold">Post Insights</h3>
              <p className="text-[11.5px] text-muted">Analytics & Performance</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-ink/5 text-ink/70 hover:bg-ink/10"
          >
            <CloseIcon size={16} />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-line/60 bg-ink/[0.02] p-4 text-center">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted">Impressions</span>
            <span className="mt-1 block text-2xl font-extrabold tracking-tight text-ink">{views.toLocaleString()}</span>
          </div>

          <div className="rounded-2xl border border-line/60 bg-ink/[0.02] p-4 text-center">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted">Accounts Reached</span>
            <span className="mt-1 block text-2xl font-extrabold tracking-tight text-ink">{reach.toLocaleString()}</span>
          </div>

          <div className="rounded-2xl border border-line/60 bg-ink/[0.02] p-4 text-center">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted">Engagement Rate</span>
            <span className="mt-1 block text-2xl font-extrabold tracking-tight text-accent">{engagementRate}%</span>
          </div>

          <div className="rounded-2xl border border-line/60 bg-ink/[0.02] p-4 text-center">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted">Shares</span>
            <span className="mt-1 block text-2xl font-extrabold tracking-tight text-ink">{shares}</span>
          </div>
        </div>

        <div className="mt-5 space-y-2.5 rounded-2xl border border-line/60 bg-ink/[0.02] p-4 text-xs font-medium text-ink/80">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5">❤️ Likes</span>
            <span className="font-bold">{likeCount}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5">💬 Comments</span>
            <span className="font-bold">{commentCount}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5">🔁 Reposts</span>
            <span className="font-bold">{repostCount}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full rounded-full bg-ink py-3 text-sm font-semibold text-bg transition-transform active:scale-95"
        >
          Close
        </button>
      </div>
    </div>
  );
}
