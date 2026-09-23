'use client';

import { useState, useTransition } from 'react';
import { setThemeAction } from '@/app/actions/profile';
import { THEME_PRESETS, type ThemePreset } from '@/lib/validation/schemas';
import { DropletIcon, MoonIcon, SunIcon } from './ui/icons';

/** Repaints the app shell (and, through globals.css, <html>) in a mode. */
export function paintShell(preset: ThemePreset) {
  const shell = document.querySelector<HTMLElement>('[data-app-theme]');
  if (!shell) return;
  shell.dataset.theme = preset;
  shell.dataset.appTheme = preset;
}

const LABEL: Record<ThemePreset, string> = { dark: 'Dark', beige: 'Beige', grey: 'Glass' };

/**
 * One tap to the next mode — dark, beige, grey, round again. Applies
 * instantly (repaint first, save behind it) and puts the old mode back if the
 * save fails, the same way the picker in Settings does.
 */
export function ModeSwitch({ initial, className = '' }: { initial: ThemePreset; className?: string }) {
  const [mode, setMode] = useState<ThemePreset>(initial);
  const [, startTransition] = useTransition();
  const next = THEME_PRESETS[(THEME_PRESETS.indexOf(mode) + 1) % THEME_PRESETS.length];

  function cycle() {
    const previous = mode;
    setMode(next);
    paintShell(next);
    startTransition(async () => {
      const res = await setThemeAction(next);
      if (!res.ok) {
        setMode(previous);
        paintShell(previous);
      }
    });
  }

  const Icon = mode === 'dark' ? MoonIcon : mode === 'beige' ? SunIcon : DropletIcon;
  return (
    <button
      type="button"
      onClick={cycle}
      aria-label={`Mode: ${LABEL[mode]}. Switch to ${LABEL[next]}`}
      className={className}
    >
      <Icon size={22} />
    </button>
  );
}
