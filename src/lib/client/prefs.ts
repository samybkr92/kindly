/**
 * Preferences that belong to a device rather than an account: text size,
 * motion, contrast, sounds and vibration. They live in localStorage and are
 * applied to <html> by PREFS_SCRIPT before the first paint, so a page never
 * flashes at the wrong size.
 *
 * Plain module (no 'use client'): the root layout imports the script string.
 */

export type TextSize = 'sm' | 'md' | 'lg' | 'xl';

export interface DevicePrefs {
  text: TextSize;
  reduceMotion: boolean;
  contrast: boolean;
  messageSounds: boolean;
  sentSound: boolean;
  ringtone: boolean;
  vibrate: boolean;
}

export const DEFAULT_PREFS: DevicePrefs = {
  text: 'md',
  reduceMotion: false,
  contrast: false,
  messageSounds: true,
  sentSound: true,
  ringtone: true,
  vibrate: true,
};

const KEY = 'kindly:prefs';
const SIZES: TextSize[] = ['sm', 'md', 'lg', 'xl'];

export function readPrefs(): DevicePrefs {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<DevicePrefs>;
    const merged = { ...DEFAULT_PREFS, ...raw };
    if (!SIZES.includes(merged.text)) merged.text = 'md';
    return merged;
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function applyPrefs(p: DevicePrefs): void {
  const el = document.documentElement;
  if (p.text === 'md') delete el.dataset.text;
  else el.dataset.text = p.text;
  if (p.reduceMotion) el.dataset.motion = 'reduce';
  else delete el.dataset.motion;
  if (p.contrast) el.dataset.contrast = 'more';
  else delete el.dataset.contrast;
}

export function writePrefs(patch: Partial<DevicePrefs>): DevicePrefs {
  const next = { ...readPrefs(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* Private windows: the change still applies to this page. */
  }
  applyPrefs(next);
  return next;
}

/**
 * Runs in <head> before the body paints: the device prefs above, and the
 * page language from the k_locale cookie.
 */
export const PREFS_SCRIPT = `(function(){try{var d=document.documentElement,p=JSON.parse(localStorage.getItem('${KEY}')||'{}');
if(p.text&&p.text!=='md'&&/^(sm|lg|xl)$/.test(p.text))d.dataset.text=p.text;
if(p.reduceMotion)d.dataset.motion='reduce';if(p.contrast)d.dataset.contrast='more';}catch(e){}
try{var m=document.cookie.match(/(?:^|; )k_locale=(en|fr)/);if(m)document.documentElement.lang=m[1];}catch(e){}})();`;
