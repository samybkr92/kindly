'use client';

import { THEME_PRESETS, type ThemePreset } from '@/lib/validation/schemas';
import { CheckIcon } from './ui/icons';

const COPY: Record<ThemePreset, { name: string; line: string }> = {
  dark: { name: 'Dark', line: 'True black. Nothing but your photos.' },
  beige: { name: 'Beige', line: 'Vintage paper and sepia ink.' },
  grey: { name: 'Grey', line: 'Liquid glass on brushed silver.' },
};

/**
 * Mode picker. Each option is a miniature of the app drawn in its own mode —
 * a card, an avatar, a photo block — so the choice is made by looking, not by
 * reading a description.
 */
export function ThemePicker({
  name = 'themePreset',
  value,
  onChange,
  disabled,
}: {
  name?: string;
  value: ThemePreset;
  onChange?: (v: ThemePreset) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset disabled={disabled}>
      <legend className="mb-2.5 text-[13px] font-medium text-muted">Mode</legend>
      <div className="grid grid-cols-3 gap-2.5">
        {THEME_PRESETS.map((preset) => {
          const selected = value === preset;
          return (
            <label
              key={preset}
              className={`relative cursor-pointer rounded-2xl p-1.5 transition-[box-shadow,transform]
                          active:scale-[0.98] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent
                          ${selected ? 'ring-2 ring-accent' : 'ring-1 ring-line hover:ring-muted/60'}`}
            >
              <input
                type="radio"
                name={name}
                value={preset}
                checked={selected}
                onChange={() => onChange?.(preset)}
                className="sr-only"
              />

              <Miniature preset={preset} />

              <span className="flex items-center justify-between gap-1 px-1 pb-0.5 pt-2">
                <span className="text-[13px] font-semibold text-ink">{COPY[preset].name}</span>
                <span
                  aria-hidden
                  className={`flex h-[18px] w-[18px] items-center justify-center rounded-full transition-colors ${
                    selected ? 'bg-accent text-bg' : 'border border-line'
                  }`}
                >
                  {selected && <CheckIcon size={11} />}
                </span>
              </span>
              <span className="hidden px-1 pb-1 text-[11px] leading-snug text-muted sm:block">
                {COPY[preset].line}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function Miniature({ preset }: { preset: ThemePreset }) {
  return (
    <span
      data-theme={preset}
      aria-hidden
      className="block overflow-hidden rounded-xl border border-line bg-bg p-2"
      style={{ backgroundImage: 'var(--k-backdrop)' }}
    >
      <span className="k-card block overflow-hidden !rounded-lg">
        <span className="flex items-center gap-1.5 p-1.5">
          <span className="h-3.5 w-3.5 shrink-0 rounded-full bg-accent" />
          <span className="h-1.5 w-8 rounded-full bg-ink/80" />
        </span>
        <span className="block h-9 bg-raised" />
        <span className="flex items-center gap-1 p-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-like" />
          <span className="h-1 w-10 rounded-full bg-muted/50" />
        </span>
      </span>
    </span>
  );
}
