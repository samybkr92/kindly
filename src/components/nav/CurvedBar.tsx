'use client';

import { useEffect, useId, useRef, useState } from 'react';

/**
 * The nav bar's indicator, after the black Pinterest-redesign bar: a fine
 * accent line that comes out from behind the logo, runs along the bottom of
 * the bar, rises into a rounded arch around the chosen tab and carries on
 * to the far end. Pick another tab and the arch glides over to it (it
 * widens a touch while it travels, then settles).
 *
 * The bar itself stays a plain pill; this draws on top of its surface and
 * under the tabs.
 */

export interface ArchGeometry {
  /** Along the bar (px). */
  length: number;
  /** Across the bar (px). */
  thickness: number;
  /** One tab's size along the bar (px). */
  item: number;
  /** Where the line starts and ends along the bar. */
  from: number;
  to: number;
  /** Horizontal bar: finish by curving up around the bar's round end. */
  wrapEnd?: boolean;
  /** Fade the line out over this many px at each end (0 = none). */
  fadeIn: number;
  fadeOut: number;
}

const INSET = 5;
const f = (n: number) => Math.round(n * 10) / 10;

function paths(g: ArchGeometry, center: number, speed: number, vertical: boolean, lift: number) {
  // v runs across the bar: `base` is the line along the bar's bottom (the
  // rail's outer edge), `crest` the top of the arch (flat when no tab is on).
  const base = g.thickness - INSET;
  const crest = base - (base - INSET) * lift;
  const stretch = Math.min(16, speed / 110);
  const wide = g.item * 1.5 + stretch;
  const narrow = g.item * 0.7 + stretch * 0.4;
  const x0 = center - wide / 2;
  const x1 = center - narrow / 2;
  const x2 = center + narrow / 2;
  // Near the bar's round end the far side steepens, so the arch flows
  // straight into the end curve instead of running past it.
  const capAt = g.wrapEnd && !vertical ? g.length - g.thickness / 2 : Infinity;
  const x3 = Math.min(center + wide / 2, Math.max(x2 + 6, capAt));
  const d = x1 - x0;
  const e = x3 - x2;
  // The rail stands on the screen's left edge: its line runs down the left
  // side and the arch opens to the right, toward the page.
  const pt = (u: number, v: number) => (vertical ? `${f(g.thickness - v)} ${f(u)}` : `${f(u)} ${f(v)}`);

  const arch =
    `C${pt(x0 + d * 0.55, base)} ${pt(x1 - d * 0.6, crest)} ${pt(x1, crest)}` +
    `L${pt(x2, crest)}` +
    `C${pt(x2 + e * 0.6, crest)} ${pt(x3 - e * 0.55, base)} ${pt(x3, base)}`;

  let line = `M${pt(Math.min(g.from, x0), base)}L${pt(x0, base)}${arch}`;
  if (g.wrapEnd && !vertical) {
    // Along the bottom, then up around the right end, a quarter of the way,
    // on the bar's own curve.
    const r = g.thickness / 2 - INSET;
    line += `L${pt(Math.max(x3, capAt), base)}A${f(r)} ${f(r)} 0 0 0 ${f(capAt + r * Math.SQRT1_2)} ${f(g.thickness / 2 + r * Math.SQRT1_2)}`;
  } else {
    line += `L${pt(Math.max(g.to, x3), base)}`;
  }
  return { line, fill: `M${pt(x0, base)}${arch}Z` };
}

function prefersStill(): boolean {
  if (typeof window === 'undefined') return true;
  return (
    document.documentElement.dataset.motion === 'reduce' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Glides a number to its target with a critically damped spring (no
 * overshoot), reporting how fast it is moving.
 */
export function useGlide(target: number): { value: number; speed: number } {
  const [state, setState] = useState({ value: target, speed: 0 });
  const s = useRef({ x: target, v: 0, first: true });

  useEffect(() => {
    const cur = s.current;
    if (cur.first || prefersStill()) {
      cur.first = false;
      cur.x = target;
      cur.v = 0;
      setState({ value: target, speed: 0 });
      return;
    }
    let raf = 0;
    let last = performance.now();
    const K = 210;
    const C = 2 * Math.sqrt(K);
    const step = (now: number) => {
      const dt = Math.min(0.034, Math.max(0, (now - last) / 1000));
      last = now;
      cur.v += (-K * (cur.x - target) - C * cur.v) * dt;
      cur.x += cur.v * dt;
      if (Math.abs(cur.x - target) < 0.25 && Math.abs(cur.v) < 4) {
        cur.x = target;
        cur.v = 0;
        setState({ value: target, speed: 0 });
        return;
      }
      setState({ value: cur.x, speed: Math.abs(cur.v) });
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);

  return state;
}

/** The accent line and its arch. `center` is the chosen tab's centre, or null. */
export function ArchLine({
  geometry,
  center,
  vertical = false,
}: {
  geometry: ArchGeometry;
  center: number | null;
  vertical?: boolean;
}) {
  const id = useId().replace(/:/g, '');
  // With no tab chosen the arch sinks where it stood.
  const lastCenter = useRef(center ?? geometry.from);
  if (center !== null) lastCenter.current = center;
  const at = useGlide(lastCenter.current);
  const shown = useGlide(center === null ? 0 : 1);
  const { line, fill } = paths(geometry, at.value, at.speed, vertical, shown.value);

  const size = vertical
    ? { width: geometry.thickness, height: geometry.length }
    : { width: geometry.length, height: geometry.thickness };
  const span = Math.max(1, geometry.length);
  const a = geometry.from / span;
  const b = geometry.to / span;
  const end = geometry.wrapEnd ? (geometry.length - INSET) / span : b;

  return (
    <svg aria-hidden className="pointer-events-none absolute left-0 top-0 overflow-visible" {...size}>
      <defs>
        <linearGradient
          id={`l${id}`}
          gradientUnits="userSpaceOnUse"
          x1={vertical ? 0 : 0}
          y1={0}
          x2={vertical ? 0 : span}
          y2={vertical ? span : 0}
        >
          <stop offset={Math.max(0, a)} stopColor="rgb(var(--k-accent))" stopOpacity={geometry.fadeIn ? 0 : 1} />
          <stop offset={Math.min(1, a + geometry.fadeIn / span)} stopColor="rgb(var(--k-accent))" stopOpacity={1} />
          <stop offset={Math.max(0, end - geometry.fadeOut / span)} stopColor="rgb(var(--k-accent))" stopOpacity={1} />
          <stop offset={Math.min(1, end)} stopColor="rgb(var(--k-accent))" stopOpacity={geometry.fadeOut ? 0 : 1} />
        </linearGradient>
        <linearGradient id={`f${id}`} x1={vertical ? '1' : '0'} y1="0" x2="0" y2={vertical ? '0' : '1'}>
          <stop offset="0" stopColor="rgb(var(--k-accent))" stopOpacity={0.13} />
          <stop offset="1" stopColor="rgb(var(--k-accent))" stopOpacity={0.02} />
        </linearGradient>
      </defs>
      <path d={fill} fill={`url(#f${id})`} opacity={shown.value} />
      <path
        d={line}
        fill="none"
        stroke={`url(#l${id})`}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
