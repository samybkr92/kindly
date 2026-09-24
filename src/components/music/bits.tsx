'use client';

import type { Song } from '@/lib/music/types';
import { toggleSong, useSongPlaying } from '@/lib/client/music';
import { useT } from '@/lib/i18n/client';
import { CloseIcon, PlayIcon } from '@/components/ui/icons';
import { MusicIcon } from '@/components/ui/icons-more';

/** Three little bars that dance while a song plays. */
export function Equalizer({ className = '' }: { className?: string }) {
  return (
    <span aria-hidden className={`k-eq inline-flex h-3 items-end gap-[2px] ${className}`}>
      <span />
      <span />
      <span />
    </span>
  );
}

export function PlayPause({
  playing,
  label,
  onClick,
  tone = 'plain',
}: {
  playing: boolean;
  label: string;
  onClick: () => void;
  tone?: 'plain' | 'photo';
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={playing}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition active:scale-90 ${
        tone === 'photo' ? 'bg-white/20 text-white' : 'bg-ink/[0.07] text-ink'
      }`}
    >
      {playing ? (
        <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
          <rect x="5" y="4" width="5" height="16" rx="1.5" />
          <rect x="14" y="4" width="5" height="16" rx="1.5" />
        </svg>
      ) : (
        <PlayIcon size={14} />
      )}
    </button>
  );
}

/** The chosen song in a composer: cover, title, artist, preview, change, remove. */
export function SongChip({
  song,
  onChange,
  onRemove,
  tone = 'plain',
}: {
  song: Song;
  onChange: () => void;
  onRemove: () => void;
  tone?: 'plain' | 'photo';
}) {
  const t = useT();
  const playing = useSongPlaying(song.id);
  const photo = tone === 'photo';
  return (
    <div className={`flex items-center gap-3 rounded-2xl p-2 pr-1.5 ${photo ? 'k-chip-photo' : 'border border-line bg-surface'}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={song.artwork} alt="" width={44} height={44} className="h-11 w-11 shrink-0 rounded-xl object-cover" />
      <button type="button" onClick={onChange} className="min-w-0 flex-1 text-left">
        <span className="flex items-center gap-1.5">
          {playing ? <Equalizer /> : <MusicIcon size={13} className="shrink-0 opacity-70" />}
          <span className="truncate text-[14px] font-semibold">{song.title}</span>
        </span>
        <span className={`block truncate text-[12.5px] ${photo ? 'text-white/70' : 'text-muted'}`}>
          {song.artist} · {t('music.change')}
        </span>
      </button>
      <PlayPause
        tone={tone}
        playing={playing}
        label={t(playing ? 'music.pause' : 'music.play', { title: song.title })}
        onClick={() => toggleSong(song.id, song.preview)}
      />
      <button
        type="button"
        aria-label={t('music.remove')}
        onClick={onRemove}
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
          photo ? 'text-white/80' : 'text-muted hover:text-ink'
        }`}
      >
        <CloseIcon size={15} />
      </button>
    </div>
  );
}
