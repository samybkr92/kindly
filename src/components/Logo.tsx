'use client';

import { useId } from 'react';
import { MOTIF_PATH, TILE_PATH } from './logo-paths';

/**
 * The kindly logo: a grey glass swirl on a black glass tile.
 *
 * "Glass" is built from light, not colour: the swirl runs light grey to dark
 * grey from the top left, carries a reflection across its upper half and a
 * bright inner rim; the tile has a lifted top, a hard-edged sheen line and a
 * lit edge. Gradient ids come from useId — several logos share a page, and a
 * logo hidden with display:none (the phone top bar on desktop) would take
 * every other logo's gradients down with it if the ids collided.
 */

type Ids = ReturnType<typeof useIds>;

function useIds() {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return {
    fill: `${id}f`, hi: `${id}h`, edge: `${id}e`, clip: `${id}c`, shadow: `${id}d`,
    base: `${id}b`, sheen: `${id}s`, rim: `${id}r`,
  };
}

function SwirlDefs({ ids }: { ids: Ids }) {
  return (
    <>
      <linearGradient id={ids.fill} x1="0.1" y1="0" x2="0.9" y2="1">
        <stop offset="0" stopColor="#E6E6E6" />
        <stop offset="0.45" stopColor="#A6A6A6" />
        <stop offset="1" stopColor="#6C6C6C" />
      </linearGradient>
      <linearGradient id={ids.hi} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.55" />
        <stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0" />
      </linearGradient>
      <linearGradient id={ids.edge} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.9" />
        <stop offset="0.6" stopColor="#FFFFFF" stopOpacity="0.12" />
        <stop offset="1" stopColor="#FFFFFF" stopOpacity="0.35" />
      </linearGradient>
      <clipPath id={ids.clip}>
        <path d={MOTIF_PATH} />
      </clipPath>
      <filter id={ids.shadow} x="-20%" y="-20%" width="140%" height="160%">
        <feDropShadow dx="0" dy="1.8" stdDeviation="1.6" floodColor="#000000" floodOpacity="0.7" />
      </filter>
    </>
  );
}

function GlassSwirl({ ids, shadow }: { ids: Ids; shadow: boolean }) {
  return (
    <>
      <g filter={shadow ? `url(#${ids.shadow})` : undefined}>
        <path d={MOTIF_PATH} fill={`url(#${ids.fill})`} />
      </g>
      <path d={MOTIF_PATH} fill={`url(#${ids.hi})`} />
      {/* Stroke clipped to the shape: only its inner half shows, as a rim. */}
      <path
        d={MOTIF_PATH}
        fill="none"
        stroke={`url(#${ids.edge})`}
        strokeWidth={1.2}
        clipPath={`url(#${ids.clip})`}
      />
    </>
  );
}

type MarkProps = {
  size?: number;
  className?: string;
  animated?: boolean | 'pulse' | 'interactive' | 'spin';
  onClick?: (e: React.MouseEvent<SVGElement | HTMLSpanElement>) => void;
};

/**
 * The swirl flat, in currentColor, cropped to its own bounds — how the logo
 * appears inside the app, Instagram-style: no tile, no glass, just the mark
 * in the mode's ink. (The glass tile is the home-screen icon only.)
 */
export function KindlyGlyph({ size = 28, className, animated = true, onClick }: MarkProps) {
  const animClass = animated === true || animated === 'interactive' 
    ? 'k-logo-interactive' 
    : animated === 'pulse' 
    ? 'k-logo-pulse' 
    : animated === 'spin' 
    ? 'k-logo-spin-once' 
    : '';

  return (
    <svg 
      width={size} 
      height={size} 
      viewBox="15 15 70 70" 
      className={`${animClass} ${className ?? ''}`} 
      role="img" 
      aria-label="kindly"
      onClick={onClick}
    >
      <path d={MOTIF_PATH} fill="currentColor" />
    </svg>
  );
}

/** The glass swirl alone — for the launch screen. */
export function KindlyMark({ size = 32, className, animated = false }: MarkProps) {
  const ids = useIds();
  const animClass = animated === true || animated === 'interactive' 
    ? 'k-logo-interactive' 
    : animated === 'pulse' 
    ? 'k-logo-pulse' 
    : '';

  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={`${animClass} ${className ?? ''}`} role="img" aria-label="kindly">
      <defs>
        <SwirlDefs ids={ids} />
      </defs>
      <GlassSwirl ids={ids} shadow={false} />
    </svg>
  );
}

/** The logo: glass swirl on its black glass tile — the app icon, in the UI. */
export function KindlyTile({ size = 40, className, animated = true }: MarkProps) {
  const ids = useIds();
  const animClass = animated === true || animated === 'interactive' 
    ? 'k-logo-interactive' 
    : animated === 'pulse' 
    ? 'k-logo-pulse' 
    : '';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={`shrink-0 ${animClass} ${className ?? ''}`}
      role="img"
      aria-label="kindly"
    >
      <defs>
        <linearGradient id={ids.base} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2C2C2C" />
          <stop offset="1" stopColor="#050505" />
        </linearGradient>
        <linearGradient id={ids.sheen} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.2" />
          <stop offset="0.42" stopColor="#FFFFFF" stopOpacity="0.05" />
          <stop offset="0.43" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={ids.rim} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.55" />
          <stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0.06" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0.22" />
        </linearGradient>
        <SwirlDefs ids={ids} />
      </defs>
      <path d={TILE_PATH} fill={`url(#${ids.base})`} />
      <path d={TILE_PATH} fill={`url(#${ids.sheen})`} />
      <path d={TILE_PATH} fill="none" stroke={`url(#${ids.rim})`} strokeWidth={2} />
      <GlassSwirl ids={ids} shadow />
    </svg>
  );
}

/**
 * Glyph + wordmark lockup, flat in currentColor. The wordmark is live text so
 * it stays crisp and remains readable by screen readers.
 */
export function KindlyLogo({ size = 30, className, animated = true }: MarkProps) {
  return (
    <span className={`inline-flex items-center gap-2 group cursor-pointer ${className ?? ''}`}>
      <KindlyGlyph size={size} animated={animated} />
      <span className="font-extrabold leading-none tracking-[-0.045em] transition-transform duration-300 group-hover:scale-105" style={{ fontSize: size * 0.95 }}>
        kindly
      </span>
    </span>
  );
}

