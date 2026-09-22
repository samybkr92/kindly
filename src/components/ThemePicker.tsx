'use client';

import { THEME_PRESETS, type ThemePreset } from '@/lib/validation/schemas';

const DESCRIPTIONS: Record<ThemePreset, string> = {
  minimal: 'Hairline borders, no shadow, system sans. Gets out of the way.',
  warm:    'Cream ground, serif headings, soft shadow. Like paper.',
  dark:    'Warm near-black. Lets your photographs carry the colour.',
  pastel:  'Lilac, rounded type, pillowy cards. Gentle.',
  retro:   'Ecru, monospace headings, hard offset border. Zine-ish.',
};

/**
 * Preset picker. Each swatch renders in its own theme rather than describing
 * it, because a preset changes font pairing and card treatment as well as
 * colour — you have to see it to choose it.
 */
export function ThemePicker({
  name = 'themePreset',
  value,
  onChange,
}: {
  name?: string;
  value: ThemePreset;
  onChange?: (v: ThemePreset) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="font-display text-xs uppercase tracking-wider text-muted">Theme</legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {THEME_PRESETS.map((preset) => (
          <label
            key={preset}
            data-theme={preset}
            className={`k-card cursor-pointer bg-surface p-3 text-ink transition-all ${
              value === preset ? 'ring-2 ring-accent ring-offset-2' : 'opacity-80 hover:opacity-100'
            }`}
          >
            <input
              type="radio"
              name={name}
              value={preset}
              checked={value === preset}
              onChange={() => onChange?.(preset)}
              className="sr-only"
            />
            <span className="block font-display text-sm capitalize">{preset}</span>
            <span className="mt-0.5 block font-body text-[11px] leading-snug text-muted">
              {DESCRIPTIONS[preset]}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
