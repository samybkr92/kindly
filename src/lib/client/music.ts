'use client';

import { useEffect, useState } from 'react';

/**
 * One player for the whole app, so two songs never play over each other:
 * starting a song anywhere (a post, a story, the picker) takes over from
 * whatever was playing. Components subscribe to know if theirs is on.
 *
 * "Sound on" is remembered for the visit, Instagram-style: once you've
 * turned it on, songs on posts start by themselves as they come into view.
 */

type State = { id: string | null; playing: boolean };
type Listener = (s: State) => void;

let audio: HTMLAudioElement | null = null;
let current: string | null = null;
const listeners = new Set<Listener>();

function state(): State {
  return { id: current, playing: Boolean(audio && current && !audio.paused) };
}

function emit() {
  const s = state();
  for (const l of listeners) l(s);
}

function el(): HTMLAudioElement {
  if (!audio) {
    audio = new Audio();
    audio.preload = 'none';
    audio.loop = true;
    for (const ev of ['play', 'pause', 'ended', 'error']) audio.addEventListener(ev, emit);
  }
  return audio;
}

export function playSong(id: string, url: string, opts: { restart?: boolean; startAtSec?: number } = {}): void {
  const a = el();
  if (current !== id || a.src !== url) {
    a.src = url;
    current = id;
    if (opts.startAtSec) a.currentTime = opts.startAtSec;
  } else if (opts.restart) {
    a.currentTime = opts.startAtSec ?? 0;
  }
  // Ease in rather than blast.
  a.volume = 0.15;
  void a.play().then(
    () => {
      const up = setInterval(() => {
        if (!audio || audio.paused) return clearInterval(up);
        audio.volume = Math.min(1, audio.volume + 0.12);
        if (audio.volume >= 1) clearInterval(up);
      }, 40);
    },
    () => emit()
  );
  emit();
}

/** Pauses — only if `id` is the one playing, when given. */
export function pauseSong(id?: string): void {
  if (!audio || (id && id !== current)) return;
  audio.pause();
  emit();
}

export function toggleSong(id: string, url: string): boolean {
  const s = state();
  if (s.id === id && s.playing) {
    pauseSong(id);
    return false;
  }
  playSong(id, url);
  return true;
}

/** Whether this song is the one playing right now. */
export function useSongPlaying(id: string | null | undefined): boolean {
  const [s, setS] = useState<State>(() => (typeof window === 'undefined' ? { id: null, playing: false } : state()));
  useEffect(() => {
    listeners.add(setS);
    return () => {
      listeners.delete(setS);
    };
  }, []);
  return Boolean(id && s.id === id && s.playing);
}

const SOUND_KEY = 'kindly:sound';

export function soundOn(): boolean {
  try {
    return sessionStorage.getItem(SOUND_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSoundOn(on: boolean): void {
  try {
    sessionStorage.setItem(SOUND_KEY, on ? '1' : '0');
  } catch {
    /* private mode: it just won't be remembered */
  }
}
