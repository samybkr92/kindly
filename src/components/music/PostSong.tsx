'use client';

import { useEffect, useRef } from 'react';
import type { Song } from '@/lib/music/types';
import { pauseSong, playSong, setSoundOn, soundOn, useSongPlaying } from '@/lib/client/music';
import { useT } from '@/lib/i18n/client';
import { MusicIcon, SoundOffIcon, SoundOnIcon } from '@/components/ui/icons-more';
import { Equalizer } from './bits';

/**
 * A post's song, Instagram's way: "♪ Title · Artist" under the author on
 * the photo, and a sound button in the corner. Once sound is on (for the
 * visit), each post's song starts as the post comes into view and stops
 * as it leaves.
 */

/** The song line under the author chip. Tapping it plays or pauses. */
export function SongPill({ song }: { song: Song }) {
  const t = useT();
  const playing = useSongPlaying(song.id);
  const text = `${song.title} · ${song.artist}`;
  const long = text.length > 26;

  return (
    <button
      type="button"
      onPointerUp={(e) => e.stopPropagation()}
      onClick={() => {
        if (playing) {
          pauseSong(song.id);
          setSoundOn(false);
        } else {
          playSong(song.id, song.preview);
          setSoundOn(true);
        }
      }}
      aria-label={t(playing ? 'music.pause' : 'music.play', { title: text })}
      className="k-chip-photo pointer-events-auto flex max-w-[210px] items-center gap-1.5 overflow-hidden rounded-full py-1 pl-2.5 pr-3 text-[11.5px] font-semibold"
    >
      {playing ? <Equalizer className="shrink-0" /> : <MusicIcon size={12} className="shrink-0" />}
      <span className="min-w-0 overflow-hidden whitespace-nowrap">
        {long && playing ? (
          <span className="k-marquee">
            {text}
            <span aria-hidden className="pl-10">
              {text}
            </span>
          </span>
        ) : (
          <span className="block truncate">{text}</span>
        )}
      </span>
    </button>
  );
}

/**
 * The sound button in the photo's corner, and the in-view autoplay: it
 * watches the media it sits in.
 */
export function SongSpeaker({ song }: { song: Song }) {
  const t = useT();
  const playing = useSongPlaying(song.id);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const media = button.current?.parentElement;
    if (!media || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.intersectionRatio >= 0.6 && soundOn()) playSong(song.id, song.preview);
        else if (entry.intersectionRatio < 0.3) pauseSong(song.id);
      },
      { threshold: [0, 0.3, 0.6, 1] }
    );
    io.observe(media);
    return () => {
      io.disconnect();
      pauseSong(song.id);
    };
  }, [song.id, song.preview]);

  return (
    <button
      ref={button}
      type="button"
      onPointerUp={(e) => e.stopPropagation()}
      onClick={() => {
        if (playing) {
          pauseSong(song.id);
          setSoundOn(false);
        } else {
          setSoundOn(true);
          playSong(song.id, song.preview);
        }
      }}
      aria-label={playing ? t('music.soundOff') : t('music.soundOn')}
      aria-pressed={playing}
      className="k-chip-photo absolute bottom-3 right-3 z-10 flex h-9 w-9 items-center justify-center rounded-full transition-transform active:scale-90"
    >
      {playing ? <SoundOnIcon size={17} /> : <SoundOffIcon size={17} />}
    </button>
  );
}

/**
 * A story's song: plays (from the top) while the story is on screen, as a
 * sticker with the cover, title and artist. The sticker is also the switch,
 * for the times a browser holds sound back until you tap.
 */
export function StorySong({ song, startAtSec = 0, x = 50, y = 82, hidden = false }: { song: Song; startAtSec?: number; x?: number; y?: number; hidden?: boolean }) {
  const t = useT();
  const playing = useSongPlaying(song.id);

  useEffect(() => {
    playSong(song.id, song.preview, { restart: true, startAtSec });
    return () => pauseSong(song.id);
  }, [song.id, song.preview, startAtSec]);

  if (hidden) return null;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        if (playing) pauseSong(song.id);
        else playSong(song.id, song.preview);
      }}
      aria-label={t(playing ? 'music.pause' : 'music.play', { title: song.title })}
      className="k-chip-photo absolute z-10 flex max-w-[78%] -translate-x-1/2 -translate-y-1/2 items-center gap-3 rounded-2xl p-2 pr-4 text-left text-white shadow-2xl"
      style={{ left: `${x}%`, top: `${y}%` }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={song.artwork} alt="" width={44} height={44} className="h-11 w-11 shrink-0 rounded-xl object-cover" />
      <span className="min-w-0">
        <span className="flex items-center gap-1.5">
          {playing ? <Equalizer className="shrink-0" /> : <MusicIcon size={13} className="shrink-0" />}
          <span className="truncate text-[14px] font-bold">{song.title}</span>
        </span>
        <span className="block truncate text-[12.5px] text-white/75">{song.artist}</span>
      </span>
    </button>
  );
}
