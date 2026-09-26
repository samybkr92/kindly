'use client';

import { useRef, useState } from 'react';
import type { Song } from '@/lib/music/types';
import { playSong, pauseSong, useSongPlaying } from '@/lib/client/music';
import type { MediaOverlay } from '@/lib/media/overlays';
import { MusicIcon } from '@/components/ui/icons-more';

function id() { return `overlay-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`; }

export function OverlayEditor({
  mediaUrl, mediaType, song, overlays, onChange, editable = true, dark = false, songStartSec = 0,
}: {
  mediaUrl: string;
  mediaType: 'image' | 'video';
  song?: Song | null;
  overlays: MediaOverlay[];
  onChange?: (next: MediaOverlay[]) => void;
  editable?: boolean;
  dark?: boolean;
  songStartSec?: number;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<'classic' | 'soft' | 'polaroid'>('classic');
  const playing = useSongPlaying(song?.id);
  const patch = (overlay: MediaOverlay, next: Partial<MediaOverlay>) => onChange?.(overlays.map((o) => o.id === overlay.id ? { ...o, ...next } : o));

  function add(kind: 'text' | 'emoji' | 'song') {
    if (!onChange || overlays.length >= 12) return;
    const value = kind === 'text' ? window.prompt('Write something for your photo')?.trim() : kind === 'emoji' ? (window.prompt('Pick an emoji', '✨')?.trim() || '✨') : song?.title;
    if (!value) return;
    onChange([...overlays, { id: id(), kind, value, x: 50, y: kind === 'song' ? 78 : 50 }]);
  }

  function move(e: React.PointerEvent, overlay: MediaOverlay) {
    if (!editable || !onChange || !frame.current) return;
    const rect = frame.current.getBoundingClientRect();
    patch(overlay, { x: Math.max(4, Math.min(96, ((e.clientX - rect.left) / rect.width) * 100)), y: Math.max(4, Math.min(96, ((e.clientY - rect.top) / rect.height) * 100)) });
  }

  return (
    <div ref={frame} className={`relative overflow-hidden ${layout === 'classic' ? 'rounded-2xl' : layout === 'soft' ? 'rounded-[3rem] ring-8 ring-white/15' : 'rounded-md border-[10px] border-white shadow-2xl'} ${dark ? 'bg-black' : 'bg-raised'}`}>
      {mediaType === 'video' ? <video src={mediaUrl} className="block max-h-[58dvh] w-full object-contain" autoPlay loop muted playsInline /> :
        // eslint-disable-next-line @next/next/no-img-element
        <img src={mediaUrl} alt="" className="block max-h-[58dvh] w-full object-contain" draggable={false} />}
      {overlays.map((overlay) => !overlay.hidden && (
        <div key={overlay.id} className="absolute z-10 -translate-x-1/2 -translate-y-1/2 touch-none select-none" style={{ left: `${overlay.x}%`, top: `${overlay.y}%` }}
          onPointerMove={(e) => e.buttons === 1 && move(e, overlay)} onPointerDown={(e) => { if (editable) (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }}>
          {overlay.kind === 'song' && song ? <button type="button" onClick={() => playing ? pauseSong(song.id) : playSong(song.id, song.preview, { startAtSec: songStartSec })} className="flex max-w-[230px] items-center gap-2 rounded-2xl bg-black/70 p-2 pr-3 text-left text-white backdrop-blur"><img src={song.artwork} alt="" className="h-10 w-10 rounded-xl object-cover" /><span className="min-w-0"><span className="block truncate text-xs font-bold">{song.title}</span><span className="block truncate text-[11px] text-white/70">{song.artist}</span></span></button> : <span className={`block rounded-xl px-3 py-2 ${overlay.kind === 'emoji' ? 'text-5xl' : 'bg-black/55 text-lg font-bold text-white backdrop-blur'}`}>{overlay.value}</span>}
          {editable && <button type="button" onClick={() => patch(overlay, { hidden: true })} className="absolute -right-2 -top-2 h-5 w-5 rounded-full bg-white text-xs text-black" aria-label="Hide sticker">×</button>}
        </div>
      ))}
      {editable && onChange && <div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-full bg-black/70 p-1 text-white backdrop-blur">
        <button type="button" onClick={() => setLayout((current) => current === 'classic' ? 'soft' : current === 'soft' ? 'polaroid' : 'classic')} className="rounded-full px-2.5 py-1.5 text-xs font-semibold" aria-label="Change layout">Layout</button>
        <button type="button" onClick={() => add('text')} className="rounded-full px-3 py-1.5 text-sm font-bold" aria-label="Add text">Aa</button>
        <button type="button" onClick={() => add('emoji')} className="rounded-full px-2.5 py-1.5 text-lg" aria-label="Add emoji">😊</button>
        {song && <button type="button" onClick={() => add('song')} className="rounded-full px-2.5 py-1.5" aria-label="Add music sticker"><MusicIcon size={16} /></button>}
      </div>}
      {editable && onChange && overlays.some((o) => o.hidden) && <div className="absolute right-3 top-3 z-20 flex flex-wrap justify-end gap-1">{overlays.filter((o) => o.hidden).map((o) => <button key={o.id} type="button" onClick={() => patch(o, { hidden: false })} className="rounded-full bg-black/70 px-2 py-1 text-[11px] text-white">Show {o.kind}</button>)}</div>}
    </div>
  );
}

export function OverlayLayer({ overlays, song }: { overlays: MediaOverlay[]; song?: Song | null }) {
  const playing = useSongPlaying(song?.id);
  return <>{overlays.map((o) => !o.hidden && <span key={o.id} className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2" style={{ left: `${o.x}%`, top: `${o.y}%` }}>
    {o.kind === 'song' && song ? <button type="button" className="pointer-events-auto flex max-w-[210px] items-center gap-2 rounded-2xl bg-black/70 p-1.5 pr-3 text-left text-white backdrop-blur" onClick={(e) => { e.stopPropagation(); playing ? pauseSong(song.id) : playSong(song.id, song.preview); }}><img src={song.artwork} alt="" className="h-9 w-9 rounded-xl object-cover" /><span className="min-w-0"><span className="block truncate text-xs font-bold">{song.title}</span><span className="block truncate text-[11px] text-white/70">{song.artist}</span></span></button> : <span className={`pointer-events-none block rounded-xl ${o.kind === 'emoji' ? 'text-5xl' : 'bg-black/55 px-3 py-2 text-lg font-bold text-white backdrop-blur'}`}>{o.value}</span>}
  </span>)}</>;
}
