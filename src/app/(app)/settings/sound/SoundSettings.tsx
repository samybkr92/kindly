'use client';

import { useEffect, useState } from 'react';
import { DEFAULT_PREFS, readPrefs, writePrefs, type DevicePrefs } from '@/lib/client/prefs';
import { playSound, previewRing } from '@/lib/client/sound';
import { useT } from '@/lib/i18n/client';
import { Group, Switch } from '@/components/settings/parts';
import { PlayIcon } from '@/components/ui/icons';

type Key = 'messageSounds' | 'sentSound' | 'ringtone' | 'vibrate';

/** Sounds and vibration on this device, each with a way to hear it first. */
export function SoundSettings() {
  const t = useT();
  const [prefs, setPrefs] = useState<DevicePrefs>(DEFAULT_PREFS);
  useEffect(() => setPrefs(readPrefs()), []);

  const canVibrate = typeof navigator !== 'undefined' && 'vibrate' in navigator;

  const row = (key: Key, label: string, sub: string, preview?: () => void) => (
    <div key={key} className="flex min-h-[58px] items-center gap-3 px-4 py-3">
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-ink">{label}</span>
        <span className="mt-0.5 block text-[13px] leading-snug text-muted">{sub}</span>
      </span>
      {preview && (
        <button
          type="button"
          onClick={preview}
          aria-label={`${t('common.play')}: ${label}`}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink/[0.07] text-ink transition active:scale-90"
        >
          <PlayIcon size={14} />
        </button>
      )}
      <Switch checked={prefs[key]} onChange={(on) => setPrefs(writePrefs({ [key]: on }))} label={label} />
    </div>
  );

  return (
    <>
      <Group title={t('sound.sounds')}>
        {row('messageSounds', t('sound.messages'), t('sound.messagesSub'), () => playSound('message', true))}
        {row('sentSound', t('sound.sent'), t('sound.sentSub'), () => playSound('sent', true))}
        {row('ringtone', t('sound.ring'), t('sound.ringSub'), previewRing)}
      </Group>
      <Group title={t('sound.haptics')} note={t('a11y.device')}>
        {row('vibrate', t('sound.vibrate'), t('sound.vibrateSub'), canVibrate ? () => navigator.vibrate?.([200, 120, 200]) : undefined)}
      </Group>
    </>
  );
}
