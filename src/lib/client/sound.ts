'use client';

import { readPrefs } from './prefs';

/**
 * kindly's small sounds, synthesised (no audio files to download): a soft
 * two-note chime for an incoming message and a light tap when yours goes.
 * Each respects Settings → Sound on this device.
 */

type Kind = 'message' | 'sent';

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  ctx ??= new Ctor();
  void ctx.resume().catch(() => undefined);
  return ctx;
}

function note(c: AudioContext, freq: number, at: number, length: number, peak: number, type: OscillatorType = 'sine') {
  const t0 = c.currentTime + at;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(peak, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
  osc.connect(gain).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + length + 0.02);
}

/** Plays a sound if this device wants it. `force` is for the preview buttons. */
export function playSound(kind: Kind, force = false): void {
  const p = readPrefs();
  if (!force && ((kind === 'message' && !p.messageSounds) || (kind === 'sent' && !p.sentSound))) return;
  const c = audio();
  if (!c) return;
  if (kind === 'message') {
    note(c, 784, 0, 0.32, 0.09);
    note(c, 1175, 0.09, 0.42, 0.07);
  } else {
    note(c, 1480, 0, 0.07, 0.05, 'triangle');
  }
}

/** A short burst of the call ringtone, for Settings → Sound. */
export function previewRing(): void {
  const c = audio();
  if (!c) return;
  for (const [f, at] of [[880, 0], [1175, 0.18], [880, 0.5], [1175, 0.68]] as const) note(c, f, at, 0.2, 0.1);
}
