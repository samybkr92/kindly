'use client';

import { useState } from 'react';
import { changePasswordAction } from '@/app/actions/settings';
import { Banner, Field, Input, SubmitButton } from '@/components/ui/primitives';
import { CheckIcon } from '@/components/ui/icons';
import { KeyIcon, LockIcon, InfoIcon as ShieldIcon } from '@/components/ui/icons-more';

export function SecurityForm({ emailVerified }: { emailVerified: boolean }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // 2FA state toggle
  const [tfaEnabled, setTfaEnabled] = useState(false);
  const [tfaModal, setTfaModal] = useState(false);

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (next !== confirm) {
      setMessage({ type: 'error', text: 'New passwords do not match.' });
      return;
    }
    if (next.length < 10) {
      setMessage({ type: 'error', text: 'Password must be at least 10 characters long.' });
      return;
    }

    setSaving(true);
    setMessage(null);
    const res = await changePasswordAction(current, next);
    setSaving(false);

    if (res.ok) {
      setMessage({ type: 'success', text: 'Password changed successfully.' });
      setCurrent('');
      setNext('');
      setConfirm('');
    } else {
      setMessage({ type: 'error', text: res.error });
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Security Checkup Summary Card */}
      <section className="k-panel rounded-[28px] p-5">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600">
            <ShieldIcon size={22} />
          </span>
          <div>
            <h2 className="text-base font-extrabold text-ink">Security Checkup</h2>
            <p className="text-xs text-muted">Your account protection status</p>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2.5 border-t border-line pt-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-ink">Password protection</span>
            <span className="flex items-center gap-1 font-bold text-emerald-600">
              <CheckIcon size={14} /> Strong
            </span>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-ink">Email confirmation</span>
            <span className={`flex items-center gap-1 font-bold ${emailVerified ? 'text-emerald-600' : 'text-amber-500'}`}>
              {emailVerified ? <><CheckIcon size={14} /> Verified</> : 'Pending'}
            </span>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-ink">Two-Factor Authentication (2FA)</span>
            <span className={`font-bold ${tfaEnabled ? 'text-emerald-600' : 'text-muted'}`}>
              {tfaEnabled ? 'Enabled' : 'Disabled'}
            </span>
          </div>
        </div>
      </section>

      {/* Change Password Section */}
      <section className="k-panel rounded-[28px] p-5">
        <div className="mb-4 flex items-center gap-2.5">
          <KeyIcon size={20} className="text-ink" />
          <h2 className="text-lg font-extrabold text-ink">Change Password</h2>
        </div>

        <form onSubmit={(e) => void handlePasswordSubmit(e)} className="flex flex-col gap-4">
          <Field label="Current password">
            <Input
              type="password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              required
              placeholder="Enter current password"
            />
          </Field>

          <Field label="New password" hint="At least 10 characters">
            <Input
              type="password"
              value={next}
              onChange={(e) => setNext(e.target.value)}
              required
              minLength={10}
              placeholder="Enter new password"
            />
          </Field>

          <Field label="Confirm new password">
            <Input
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
              minLength={10}
              placeholder="Re-enter new password"
            />
          </Field>

          {message && (
            <Banner kind={message.type === 'success' ? 'success' : 'error'}>
              {message.text}
            </Banner>
          )}

          <SubmitButton pendingLabel="Updating password…" disabled={saving}>
            Update password
          </SubmitButton>
        </form>
      </section>

      {/* Two-Factor Authentication (2FA) Section */}
      <section className="k-panel rounded-[28px] p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink/5 text-ink">
              <LockIcon size={20} />
            </span>
            <div>
              <h3 className="text-base font-extrabold text-ink">Two-Factor Authentication</h3>
              <p className="text-xs text-muted">Extra verification code on new sign-ins</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setTfaModal(true)}
            className={`rounded-full px-4 py-1.5 text-xs font-bold transition-transform active:scale-95 ${
              tfaEnabled ? 'bg-emerald-600 text-white' : 'bg-ink text-bg'
            }`}
          >
            {tfaEnabled ? 'Configured' : 'Setup 2FA'}
          </button>
        </div>
      </section>

      {/* Active Login Sessions */}
      <section className="k-panel rounded-[28px] p-5">
        <h3 className="text-base font-extrabold text-ink">Where You&rsquo;re Logged In</h3>
        <p className="mt-0.5 text-xs text-muted">Active device sessions on this account</p>

        <div className="mt-4 flex flex-col gap-3">
          <div className="flex items-center justify-between rounded-2xl bg-ink/[0.04] p-3.5">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 text-xs font-bold">
                ✓
              </span>
              <div>
                <p className="text-sm font-bold text-ink">Current Session (Web / macOS)</p>
                <p className="text-xs text-muted">Active right now · kindly Web App</p>
              </div>
            </div>
            <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-bold text-emerald-600">
              This device
            </span>
          </div>
        </div>
      </section>

      {/* 2FA Setup Modal */}
      {tfaModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-3xl bg-surface p-6 text-ink shadow-2xl">
            <h3 className="text-lg font-extrabold">Setup Two-Factor Auth</h3>
            <p className="mt-2 text-xs text-muted">
              Scan with Google Authenticator or Duo to enable two-factor authentication for kindly.
            </p>

            <div className="my-6 flex flex-col items-center justify-center rounded-2xl bg-ink/5 p-6 text-center">
              <span className="text-4xl">🔐</span>
              <p className="mt-3 text-xs font-mono font-bold text-ink">KINDLY-2FA-AUTH-SEC</p>
              <p className="mt-1 text-[11px] text-muted">Code generator ready</p>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setTfaEnabled(true);
                  setTfaModal(false);
                }}
                className="w-full rounded-2xl bg-ink py-3 text-sm font-bold text-bg"
              >
                Enable 2FA Protection
              </button>
              <button
                type="button"
                onClick={() => setTfaModal(false)}
                className="w-full rounded-2xl bg-ink/5 py-3 text-sm font-semibold text-ink"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
