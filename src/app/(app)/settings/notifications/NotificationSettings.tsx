'use client';

import { useEffect, useState, useTransition } from 'react';
import { NOTIFY_KINDS, type NotifyKind } from '@/lib/validation/schemas';
import {
  pauseNotificationsAction, removePushSubscriptionAction, savePushSubscriptionAction, sendTestPushAction,
  setNotifyAction,
} from '@/app/actions/settings';
import { pushState, subscribePush, unsubscribePush, type PushState } from '@/lib/client/push';
import { useLocale, useT } from '@/lib/i18n/client';
import type { MessageKey } from '@/lib/i18n';
import { ActionRow, Group, RowIcon, Status, Switch, ToggleRow } from '@/components/settings/parts';
import { BellIcon, ClockIcon } from '@/components/ui/icons-more';
import { SendIcon } from '@/components/ui/icons';

const PAUSES = [
  { hours: 1, key: 'notif.for1h' },
  { hours: 8, key: 'notif.for8h' },
  { hours: 24, key: 'notif.for1d' },
  { hours: 168, key: 'notif.for1w' },
] as const;

/**
 * Notifications: this device's push switch (with the reason when it can't be
 * turned on — an iPhone not yet on the Home Screen, a blocked permission),
 * a pause for everything, and one switch per kind of thing.
 */
export function NotificationSettings({
  initialNotify,
  initialPausedUntil,
}: {
  initialNotify: Record<NotifyKind, boolean>;
  initialPausedUntil: string | null;
}) {
  const t = useT();
  const locale = useLocale();
  const [push, setPush] = useState<PushState | null>(null);
  const [notify, setNotify] = useState(initialNotify);
  const [pausedUntil, setPausedUntil] = useState(initialPausedUntil);
  const [choosingPause, setChoosingPause] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    void pushState().then(setPush).catch(() => setPush('unsupported'));
  }, []);

  function flash(message: string) {
    setOkMsg(message);
    setTimeout(() => setOkMsg(null), 3500);
  }

  function togglePush(on: boolean) {
    setError(null);
    startTransition(async () => {
      try {
        if (on) {
          const sub = await subscribePush();
          const res = await savePushSubscriptionAction(sub);
          if (!res.ok) throw new Error(res.error);
          setPush('on');
        } else {
          const endpoint = await unsubscribePush();
          if (endpoint) await removePushSubscriptionAction(endpoint);
          setPush('off');
        }
      } catch (err) {
        const reason = err instanceof Error ? err.message : '';
        if (reason === 'denied') setPush('denied');
        else if (reason !== 'dismissed') setError(reason || t('common.error'));
      }
    });
  }

  function sendTest() {
    setError(null);
    startTransition(async () => {
      const res = await sendTestPushAction();
      if (res.ok) flash(t('notif.testSent'));
      else setError(res.error);
    });
  }

  function pause(hours: number | null) {
    setError(null);
    setChoosingPause(false);
    startTransition(async () => {
      const res = await pauseNotificationsAction(hours);
      if (res.ok) setPausedUntil(res.data.until);
      else setError(res.error);
    });
  }

  function toggleKind(kind: NotifyKind, on: boolean) {
    setError(null);
    setNotify((n) => ({ ...n, [kind]: on }));
    startTransition(async () => {
      const res = await setNotifyAction(kind, on);
      if (!res.ok) {
        setNotify((n) => ({ ...n, [kind]: !on }));
        setError(res.error);
      }
    });
  }

  const pushNote: Partial<Record<PushState, MessageKey>> = {
    'not-ready': 'notif.notReady',
    unsupported: 'notif.unsupported',
    'ios-install': 'notif.ios',
    denied: 'notif.denied',
  };
  const canSwitch = push === 'on' || push === 'off';
  const until = pausedUntil
    ? new Date(pausedUntil).toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-GB', {
        weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
      })
    : null;

  return (
    <>
      <Group title={t('notif.device')} note={push && pushNote[push] ? t(pushNote[push]!) : undefined}>
        <div className="flex min-h-[58px] items-center gap-3.5 px-4 py-3">
          <RowIcon><BellIcon size={19} /></RowIcon>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold text-ink">{t('notif.push')}</span>
            <span className="mt-0.5 block text-[13px] leading-snug text-muted">
              {push === 'on' ? t('notif.pushOn') : t('notif.pushOff')}
            </span>
          </span>
          {push === null ? (
            <span className="k-skeleton h-[30px] w-[50px] rounded-full" />
          ) : (
            <Switch
              checked={push === 'on'}
              onChange={togglePush}
              label={t('notif.push')}
              disabled={!canSwitch || pending}
            />
          )}
        </div>
        {push === 'on' && (
          <ActionRow
            icon={<RowIcon><SendIcon size={18} /></RowIcon>}
            label={t('notif.test')}
            onClick={sendTest}
            disabled={pending}
          />
        )}
      </Group>
      <Status error={error} ok={okMsg} />

      <Group>
        <ToggleRow
          icon={<RowIcon><ClockIcon size={19} /></RowIcon>}
          label={t('notif.pause')}
          sub={until ? t('notif.pausedUntil', { time: until }) : t('notif.pauseSub')}
          checked={Boolean(pausedUntil) || choosingPause}
          onChange={(on) => (on ? setChoosingPause(true) : choosingPause ? setChoosingPause(false) : pause(null))}
          disabled={pending}
        />
        {choosingPause && (
          <div className="px-4 pb-4 pt-3">
            <p className="mb-2 text-[12.5px] font-medium text-muted">{t('notif.pauseFor')}</p>
            <div className="grid grid-cols-4 gap-2">
              {PAUSES.map((p) => (
                <button
                  key={p.hours}
                  type="button"
                  onClick={() => pause(p.hours)}
                  className="rounded-full bg-ink/[0.07] px-2 py-2.5 text-[13px] font-semibold text-ink transition
                             hover:bg-ink/[0.12] active:scale-95"
                >
                  {t(p.key)}
                </button>
              ))}
            </div>
          </div>
        )}
      </Group>

      <Group title={t('notif.what')}>
        {NOTIFY_KINDS.map((kind) => (
          <ToggleRow
            key={kind}
            label={t(`notif.k.${kind}` as MessageKey)}
            sub={t(`notif.k.${kind}Sub` as MessageKey)}
            checked={notify[kind]}
            onChange={(on) => toggleKind(kind, on)}
          />
        ))}
      </Group>
    </>
  );
}
