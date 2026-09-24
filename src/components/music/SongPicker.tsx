'use client';

import { useEffect, useRef, useState } from 'react';
import type { Song } from '@/lib/music/types';
import { pauseSong, toggleSong, useSongPlaying } from '@/lib/client/music';
import { useT } from '@/lib/i18n/client';
import { CloseIcon, SearchIcon } from '@/components/ui/icons';
import { Equalizer, PlayPause } from './bits';

/**
 * "Add music", Instagram's way: what's popular first, a search box for any
 * song or artist, a preview button on every row, and one tap to choose.
 * A sheet from the bottom on phones, a card in the middle on bigger screens.
 */
export function SongPicker({ onPick, onClose }: { onPick: (song: Song) => void; onClose: () => void }) {
  const t = useT();
  const [q, setQ] = useState('');
  const [songs, setSongs] = useState<Song[] | null>(null);
  const [error, setError] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  function close() {
    pauseSong();
    onClose();
  }

  useEffect(() => {
    input.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // Registered once; `close` only calls stable functions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    const timer = setTimeout(
      async () => {
        setError(false);
        try {
          const res = await fetch(`/api/music/search?q=${encodeURIComponent(q.trim())}`, { signal: ctrl.signal });
          if (!res.ok) throw new Error(String(res.status));
          const body = (await res.json()) as { songs: Song[] };
          setSongs(body.songs);
        } catch (err) {
          if ((err as Error).name !== 'AbortError') {
            setSongs([]);
            setError(true);
          }
        }
      },
      q ? 280 : 0
    );
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [q]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('music.title')}
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/55 sm:items-center"
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      <div
        className="k-sheet flex max-h-[86dvh] w-full flex-col overflow-hidden rounded-t-[28px] bg-surface text-ink shadow-float
                   sm:max-h-[78vh] sm:max-w-md sm:rounded-[28px]"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-ink/15 sm:hidden" aria-hidden />
        <div className="flex items-center gap-2 px-4 pb-2 pt-3">
          <h2 className="flex-1 text-[19px] font-extrabold tracking-[-0.02em]">{t('music.title')}</h2>
          <button
            type="button"
            onClick={close}
            aria-label={t('common.cancel')}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-ink/[0.07] text-ink"
          >
            <CloseIcon size={16} />
          </button>
        </div>

        <label className="relative mx-4 mb-2 block">
          <span className="sr-only">{t('music.search')}</span>
          <SearchIcon size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input
            ref={input}
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('music.search')}
            className="h-11 w-full rounded-full bg-ink/[0.07] pl-10 pr-4 text-[16px] text-ink placeholder:text-muted focus:outline-none"
          />
        </label>

        <p className="px-5 pb-1 pt-1 text-[12px] font-bold uppercase tracking-[0.06em] text-muted">
          {q.trim() ? t('music.results') : t('music.popular')}
        </p>

        <ul className="min-h-[240px] flex-1 overflow-y-auto overscroll-contain px-2 pb-2">
          {songs === null
            ? Array.from({ length: 7 }, (_, i) => (
                <li key={i} className="flex items-center gap-3 px-2 py-2">
                  <span className="k-skeleton h-12 w-12 rounded-xl" />
                  <span className="flex-1">
                    <span className="k-skeleton block h-3.5 w-2/3 rounded-full" />
                    <span className="k-skeleton mt-2 block h-3 w-1/3 rounded-full" />
                  </span>
                </li>
              ))
            : songs.map((s) => (
                <SongRow
                  key={s.id}
                  song={s}
                  onPick={() => {
                    pauseSong();
                    onPick(s);
                  }}
                />
              ))}
          {songs && songs.length === 0 && (
            <li className="px-4 py-10 text-center text-[14px] text-muted">{error ? t('music.error') : t('music.none')}</li>
          )}
        </ul>

        <p className="border-t border-line px-5 py-2.5 text-center text-[11px] text-muted">{t('music.credit')}</p>
      </div>
    </div>
  );
}

function SongRow({ song, onPick }: { song: Song; onPick: () => void }) {
  const t = useT();
  const playing = useSongPlaying(song.id);
  return (
    <li className="flex items-center gap-1 rounded-2xl pr-1 transition-colors hover:bg-ink/[0.04]">
      <button type="button" onClick={onPick} className="flex min-w-0 flex-1 items-center gap-3 px-2 py-2 text-left">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={song.artwork}
          alt=""
          width={48}
          height={48}
          loading="lazy"
          className="h-12 w-12 shrink-0 rounded-xl object-cover"
        />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            {playing && <Equalizer className="text-ink" />}
            <span className="truncate text-[15px] font-semibold">{song.title}</span>
          </span>
          <span className="block truncate text-[13px] text-muted">{song.artist}</span>
        </span>
      </button>
      <PlayPause
        playing={playing}
        label={t(playing ? 'music.pause' : 'music.play', { title: song.title })}
        onClick={() => toggleSong(song.id, song.preview)}
      />
    </li>
  );
}
