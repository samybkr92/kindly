'use client';

import { useState, useTransition } from 'react';
import { FEEDBACK_KINDS, FEEDBACK_MAX, type FeedbackKind } from '@/lib/validation/schemas';
import { sendFeedbackAction } from '@/app/actions/settings';
import { useT } from '@/lib/i18n/client';
import { Button, Textarea } from '@/components/ui/primitives';

/** Settings → Report a problem: what it is about, and what happened. */
export function FeedbackForm() {
  const t = useT();
  const [kind, setKind] = useState<FeedbackKind>('bug');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, startTransition] = useTransition();

  if (sent) {
    return (
      <div className="flex flex-col items-start gap-3 p-4">
        <p role="status" className="text-[15px] font-semibold text-ink">{t('support.thanks')}</p>
        <Button variant="ghost" size="sm" onClick={() => { setSent(false); setMessage(''); }}>
          {t('support.report')}
        </Button>
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-3 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        startTransition(async () => {
          const res = await sendFeedbackAction(kind, message);
          if (res.ok) setSent(true);
          else setError(res.error);
        });
      }}
    >
      <div role="radiogroup" aria-label={t('support.report')} className="flex flex-wrap gap-2">
        {FEEDBACK_KINDS.map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={kind === k}
            onClick={() => setKind(k)}
            className={`rounded-full px-3.5 py-2 text-[13px] font-semibold transition active:scale-95 ${
              kind === k ? 'bg-ink text-bg' : 'bg-ink/[0.07] text-ink hover:bg-ink/[0.12]'
            }`}
          >
            {t(`support.k.${k}`)}
          </button>
        ))}
      </div>
      <Textarea
        rows={4}
        value={message}
        maxLength={FEEDBACK_MAX}
        onChange={(e) => setMessage(e.target.value)}
        placeholder={t('support.placeholder')}
        aria-label={t('support.placeholder')}
        required
      />
      {error && <p role="alert" className="text-[13px] text-red-500">{error}</p>}
      <Button type="submit" disabled={pending || message.trim().length < 5} className="self-start">
        {pending ? t('support.sending') : t('support.send')}
      </Button>
    </form>
  );
}
