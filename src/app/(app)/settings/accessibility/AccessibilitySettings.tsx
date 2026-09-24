'use client';

import { useEffect, useState } from 'react';
import { DEFAULT_PREFS, readPrefs, writePrefs, type DevicePrefs, type TextSize } from '@/lib/client/prefs';
import { useT } from '@/lib/i18n/client';
import { Group, RowIcon, ToggleRow } from '@/components/settings/parts';
import { ContrastIcon, TextSizeIcon } from '@/components/ui/icons-more';
import { SparkleIcon } from '@/components/ui/icons';

const SIZES: TextSize[] = ['sm', 'md', 'lg', 'xl'];

/** Text size, motion and contrast for this device. Applied the moment they change. */
export function AccessibilitySettings() {
  const t = useT();
  const [prefs, setPrefs] = useState<DevicePrefs>(DEFAULT_PREFS);
  useEffect(() => setPrefs(readPrefs()), []);

  const set = (patch: Partial<DevicePrefs>) => setPrefs(writePrefs(patch));

  return (
    <>
      <Group title={t('a11y.text')}>
        <div className="p-4">
          <div className="mb-4 flex items-center gap-3">
            <RowIcon><TextSizeIcon size={19} /></RowIcon>
            <p className="min-w-0 flex-1 text-[15px] leading-snug text-ink">{t('a11y.preview')}</p>
          </div>
          {/* "Aa" at each size: reads in any language and never truncates. */}
          <div role="radiogroup" aria-label={t('a11y.text')} className="relative flex rounded-full bg-ink/[0.07] p-1">
            <span
              aria-hidden
              className="k-active k-slide absolute inset-y-1 left-1 rounded-full"
              style={{
                width: `calc((100% - 0.5rem) / ${SIZES.length})`,
                transform: `translateX(${SIZES.indexOf(prefs.text) * 100}%)`,
              }}
            />
            {SIZES.map((id, i) => {
              const on = prefs.text === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  aria-label={t(`a11y.${id}`)}
                  onClick={() => set({ text: id })}
                  className={`relative z-10 flex h-11 flex-1 items-center justify-center rounded-full font-bold transition-colors ${
                    on ? 'k-active-ink' : 'text-muted hover:text-ink'
                  }`}
                  style={{ fontSize: 12 + i * 3 }}
                >
                  Aa
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-center text-[12.5px] font-medium text-muted">{t(`a11y.${prefs.text}`)}</p>
        </div>
      </Group>

      <Group title={t('a11y.display')} note={t('a11y.device')}>
        <ToggleRow
          icon={<RowIcon><SparkleIcon size={19} /></RowIcon>}
          label={t('a11y.motion')}
          sub={t('a11y.motionSub')}
          checked={prefs.reduceMotion}
          onChange={(reduceMotion) => set({ reduceMotion })}
        />
        <ToggleRow
          icon={<RowIcon><ContrastIcon size={19} /></RowIcon>}
          label={t('a11y.contrast')}
          sub={t('a11y.contrastSub')}
          checked={prefs.contrast}
          onChange={(contrast) => set({ contrast })}
        />
      </Group>
    </>
  );
}
