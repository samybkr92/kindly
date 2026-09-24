import type { VibeId } from '@/lib/validation/schemas';

/**
 * Chat vibes: a per-conversation look, Instagram-chat-theme style. Each sets
 * the thread's background and both bubble styles; `default` defers to the
 * viewer's own mode. Colours live here, in one table, so the picker, the
 * thread and the server's "changed the vibe to …" line all agree.
 */
export interface Vibe {
  id: VibeId;
  name: string;
  /** CSS background for the message area. */
  bg: string;
  mine: string;
  mineText: string;
  theirs: string;
  theirsText: string;
  /** Timestamps, events, call lines. */
  meta: string;
  /** Frost the other person's bubbles (glassy vibes). */
  frosted?: boolean;
  /** Which way the chrome (header, composer) leans; `auto` follows the mode. */
  tone: 'dark' | 'light' | 'auto';
}

export const VIBES: Record<VibeId, Vibe> = {
  default: {
    id: 'default', tone: 'auto', name: 'Default', bg: 'transparent',
    mine: 'rgb(var(--k-ink))', mineText: 'rgb(var(--k-bg))',
    theirs: 'rgb(var(--k-ink) / 0.09)', theirsText: 'rgb(var(--k-ink))',
    meta: 'rgb(var(--k-muted))',
  },
  midnight: {
    id: 'midnight', tone: 'dark', name: 'Midnight',
    bg: 'radial-gradient(120% 80% at 20% 0%, #2c2a70 0%, #0c0b22 55%, #05050e 100%)',
    mine: 'linear-gradient(135deg, #7a66ff, #3b82f6)', mineText: '#ffffff',
    theirs: 'rgba(255,255,255,0.1)', theirsText: '#eef0ff', meta: 'rgba(238,240,255,0.55)', frosted: true,
  },
  sunset: {
    id: 'sunset', tone: 'dark', name: 'Sunset',
    bg: 'linear-gradient(160deg, #ffb088 0%, #ff6f91 48%, #8e3a80 100%)',
    mine: 'linear-gradient(135deg, #ff9a3c, #ff3f73)', mineText: '#ffffff',
    theirs: 'rgba(255,255,255,0.3)', theirsText: '#ffffff', meta: 'rgba(255,255,255,0.8)', frosted: true,
  },
  ocean: {
    id: 'ocean', tone: 'dark', name: 'Ocean',
    bg: 'linear-gradient(170deg, #0f4c75 0%, #1b6ca8 45%, #08263f 100%)',
    mine: 'linear-gradient(135deg, #2fd3c0, #1f8fff)', mineText: '#ffffff',
    theirs: 'rgba(255,255,255,0.15)', theirsText: '#eaf6ff', meta: 'rgba(234,246,255,0.65)', frosted: true,
  },
  forest: {
    id: 'forest', tone: 'dark', name: 'Forest',
    bg: 'linear-gradient(165deg, #23452f 0%, #10281b 60%, #081510 100%)',
    mine: 'linear-gradient(135deg, #8bd17c, #2e8b57)', mineText: '#06140c',
    theirs: 'rgba(255,255,255,0.12)', theirsText: '#eef7ee', meta: 'rgba(238,247,238,0.6)', frosted: true,
  },
  rose: {
    id: 'rose', tone: 'light', name: 'Rose',
    bg: 'linear-gradient(160deg, #ffe6ee 0%, #ffc6d6 50%, #f7a3bf 100%)',
    mine: 'linear-gradient(135deg, #ff6394, #d9437a)', mineText: '#ffffff',
    theirs: 'rgba(255,255,255,0.75)', theirsText: '#4a1f2e', meta: 'rgba(74,31,46,0.6)',
  },
  aurora: {
    id: 'aurora', tone: 'dark', name: 'Aurora',
    bg: 'radial-gradient(90% 55% at 10% 10%, rgba(62,232,181,0.55) 0%, transparent 60%), radial-gradient(80% 55% at 95% 35%, rgba(123,97,255,0.55) 0%, transparent 60%), radial-gradient(80% 55% at 45% 100%, rgba(255,95,162,0.45) 0%, transparent 60%), #0a0e18',
    mine: 'linear-gradient(135deg, #7b61ff, #29d6a8)', mineText: '#ffffff',
    theirs: 'rgba(255,255,255,0.12)', theirsText: '#f2f5ff', meta: 'rgba(242,245,255,0.6)', frosted: true,
  },
  mono: {
    id: 'mono', tone: 'dark', name: 'Mono', bg: '#000000',
    mine: '#ffffff', mineText: '#000000',
    theirs: '#1c1c1c', theirsText: '#ffffff', meta: 'rgba(255,255,255,0.5)',
  },
  paper: {
    id: 'paper', tone: 'light', name: 'Paper',
    bg: 'radial-gradient(120% 90% at 50% 40%, transparent 55%, rgba(120,84,44,0.18)), #eee3cc',
    mine: '#3a2a1e', mineText: '#f5eede',
    theirs: '#fbf6ea', theirsText: '#34261c', meta: 'rgba(52,38,28,0.6)',
  },
  glass: {
    id: 'glass', tone: 'light', name: 'Glass',
    bg: 'radial-gradient(60% 50% at 15% 0%, #ffffff, transparent 70%), radial-gradient(55% 50% at 95% 30%, #b3bac8, transparent 70%), linear-gradient(160deg, #e8ebf1, #cbd0db)',
    mine: 'rgba(30,36,52,0.88)', mineText: '#ffffff',
    theirs: 'rgba(255,255,255,0.55)', theirsText: '#16171b', meta: 'rgba(22,23,27,0.55)', frosted: true,
  },
  lavender: {
    id: 'lavender', tone: 'light', name: 'Lavender',
    bg: 'radial-gradient(70% 55% at 85% 0%, #fbf7ff 0%, transparent 70%), radial-gradient(60% 50% at 0% 100%, #d9ccff 0%, transparent 70%), linear-gradient(165deg, #efe8ff, #dcd0fb)',
    mine: 'linear-gradient(135deg, #8f7cf6, #6a55e6)', mineText: '#ffffff',
    theirs: 'rgba(255,255,255,0.78)', theirsText: '#2b2146', meta: 'rgba(43,33,70,0.55)', frosted: true,
  },
  noir: {
    id: 'noir', tone: 'dark', name: 'Noir',
    bg: 'radial-gradient(80% 50% at 50% 0%, rgba(201,169,106,0.16), transparent 70%), #080706',
    mine: 'linear-gradient(135deg, #e6c98f, #b8914f)', mineText: '#17120a',
    theirs: '#1a1814', theirsText: '#f3ead8', meta: 'rgba(230,212,176,0.55)',
  },
};

export const VIBE_LIST = Object.values(VIBES);

/**
 * Header and composer colours that read on a vibe's background. `auto` hands
 * back the mode's own tokens, so the default vibe is simply the app.
 */
export function vibeChrome(v: Vibe) {
  if (v.tone === 'auto') {
    return {
      bar: 'rgb(var(--k-bg) / 0.86)',
      ink: 'rgb(var(--k-ink))',
      muted: 'rgb(var(--k-muted))',
      field: 'rgb(var(--k-ink) / 0.06)',
      line: 'rgb(var(--k-line))',
    };
  }
  const dark = v.tone === 'dark';
  return {
    bar: dark ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.4)',
    ink: dark ? '#ffffff' : v.theirsText,
    muted: v.meta,
    field: dark ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.62)',
    line: dark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)',
  };
}
