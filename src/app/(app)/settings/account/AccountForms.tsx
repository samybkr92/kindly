'use client';

import { useState, useTransition } from 'react';
import { useFormState } from 'react-dom';
import { resendVerificationAction } from '@/app/actions/auth';
import { changePasswordAction, deleteAccountAction } from '@/app/actions/settings';
import { useT } from '@/lib/i18n/client';
import { ActionRow, RowIcon } from '@/components/settings/parts';
import { Button, Field, Input, SubmitButton } from '@/components/ui/primitives';
import { MailIcon, TrashIcon } from '@/components/ui/icons-more';

export function ResendConfirmation({ email }: { email: string }) {
  const t = useT();
  const [state, formAction] = useFormState(resendVerificationAction, null);
  return state?.ok ? (
    <p role="status" className="px-4 py-3.5 text-[13.5px] text-muted">{t('account.resent')}</p>
  ) : (
    <form action={formAction}>
      <input type="hidden" name="email" value={email} />
      <ActionRow type="submit" icon={<RowIcon><MailIcon size={19} /></RowIcon>} label={t('account.resend')}
                 sub={state && !state.ok ? <span className="text-red-500">{state.error}</span> : undefined} />
    </form>
  );
}

export function ChangePassword() {
  const t = useT();
  const [error, setError] = useState<{ field?: string; message: string } | null>(null);
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();

  function submit(form: HTMLFormElement) {
    const data = new FormData(form);
    const current = String(data.get('current') ?? '');
    const next = String(data.get('next') ?? '');
    if (next !== String(data.get('repeat') ?? '')) {
      setError({ field: 'repeat', message: t('account.mismatch') });
      return;
    }
    setError(null);
    setDone(false);
    startTransition(async () => {
      const res = await changePasswordAction(current, next);
      if (res.ok) {
        setDone(true);
        form.reset();
      } else {
        setError({ field: res.field, message: res.error });
      }
    });
  }

  const fieldError = (f: string) => (error?.field === f ? error.message : undefined);

  return (
    <form
      className="flex flex-col gap-4 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        submit(e.currentTarget);
      }}
    >
      <Field label={t('account.current')} error={fieldError('current')}>
        <Input name="current" type="password" autoComplete="current-password" required />
      </Field>
      <Field label={t('account.new')} hint={t('account.newHint')} error={fieldError('next')}>
        <Input name="next" type="password" autoComplete="new-password" minLength={10} required />
      </Field>
      <Field label={t('account.repeat')} error={fieldError('repeat')}>
        <Input name="repeat" type="password" autoComplete="new-password" minLength={10} required />
      </Field>
      {error && !error.field && <p role="alert" className="text-[13px] text-red-500">{error.message}</p>}
      {done && <p role="status" className="text-[13px] font-medium text-ink">{t('account.changed')}</p>}
      <Button type="submit" disabled={pending} className="self-start">
        {pending ? t('account.saving') : t('account.change')}
      </Button>
    </form>
  );
}

export function DeleteAccount() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [typed, setTyped] = useState('');

  if (!open) {
    return (
      <ActionRow
        danger
        icon={<RowIcon tone="danger"><TrashIcon size={19} /></RowIcon>}
        label={t('account.deleteOpen')}
        onClick={() => setOpen(true)}
      />
    );
  }

  return (
    <form
      className="flex flex-col gap-4 p-4"
      action={async (data) => {
        setError(null);
        const res = await deleteAccountAction(String(data.get('password') ?? ''), String(data.get('confirm') ?? ''));
        if (res?.error) setError(res.error);
      }}
    >
      <p className="text-[13.5px] leading-relaxed text-ink">{t('account.deleteIntro')}</p>
      <Field label={t('account.deletePassword')}>
        <Input name="password" type="password" autoComplete="current-password" required />
      </Field>
      <Field label={t('account.deleteType')}>
        <Input
          name="confirm"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          required
        />
      </Field>
      {error && <p role="alert" className="text-[13px] text-red-500">{error}</p>}
      <div className="flex gap-2">
        <SubmitButton
          variant="danger"
          pendingLabel={t('account.deleting')}
          disabled={typed.trim().toUpperCase() !== 'DELETE'}
          className="!border-red-500/40 !text-red-500"
        >
          {t('account.deleteButton')}
        </SubmitButton>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          {t('common.cancel')}
        </Button>
      </div>
    </form>
  );
}
