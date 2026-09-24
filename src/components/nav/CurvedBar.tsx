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
  /** Horizontal bar with a round end: keep the last tab's arch inside it. */
  wrapEnd?: boolean;
  /** Fade the line out over this many px at each end (0 = none). */
  fadeIn: number;
  fadeOut: number;
}

const INSET = 7; // the base line, from the bar's bottom edge
const TOP = 5; // the arch's top, from the bar's top edge
const f = (n: number) => Math.round(n * 10) / 10;

/**
 * One arch, shaped like the reference: a tab with gently sloped sides,
 * rounded top corners and soft flares where it leaves the base line — not a
 * dome, not a box. Sizes follow the tab, so it keeps its shape on every
 * screen. `farLimit` stops the far side at the bar's end (the last tab),
 * tightening only that side.
 */
function paths(g: ArchGeometry, center: number, speed: number, vertical: boolean, lift: number) {
  // v runs across the bar: `base` is the line along the bar's bottom (the
  // rail's outer edge), `crest` the top of the arch (flat when no tab is on).
  const base = g.thickness - INSET;
  const H = (base - TOP) * lift;
  const crest = base - H;
  const s = g.item;
  // In flight the arch widens like something liquid, then settles.
  const stretch = Math.min(24, speed / 70);

  // Proportions taken from the reference: a wide, flat-topped tab almost as
  // wide as the tab slot, reaching nearly to the bar's top edge, with near-
  // upright sides, rounded top corners and a generous curve at the foot.
  const W = s * 0.68 + stretch / 2; // half-width at the base
  const P = s * 0.25; // flat top, each side
  const tx = s * 0.15; // top corner, across…
  const ty = H * 0.22; // …and down
  const fx = s * 0.24; // the curve out of the base line
  const fy = H * 0.3;

  const farLimit = g.wrapEnd && !vertical ? g.length - 18 : Infinity;
  const Wr = Math.min(W, farLimit - center);
  const squeeze = Math.min(1, Math.max(0, (Wr - P) / (tx + fx)));
  const txr = tx * squeeze;
  const fxr = fx * squeeze;
  const tyr = Math.min(ty, H * 0.55);
  const fyr = fy * squeeze;

  // The rail stands on the screen's left edge: its line runs down the left
  // side and the arch opens to the right, toward the page.
  const pt = (u: number, v: number) => (vertical ? `${f(g.thickness - v)} ${f(u)}` : `${f(u)} ${f(v)}`);
  const unit = (ax: number, ay: number, bx: number, by: number) => {
    const l = Math.hypot(bx - ax, by - ay) || 1;
    return [(bx - ax) / l, (by - ay) / l];
  };

  // Left side, base → crest.
  const A = [center - W, base];
  const B = [center - W + fx, base - fy];
  const C = [center - P - tx, crest + ty];
  const D = [center - P, crest];
  const [ux, uy] = unit(B[0], B[1], C[0], C[1]);
  // Right side, crest → base.
  const D2 = [center + P, crest];
  const C2 = [center + P + txr, crest + tyr];
  const B2 = [center + Wr - fxr, base - fyr];
  const A2 = [center + Wr, base];
  const [vx, vy] = unit(C2[0], C2[1], B2[0], B2[1]);
  const k1 = Math.hypot(fx, fy) * 0.45;
  const k2 = Math.hypot(fxr, fyr) * 0.45;

  const arch =
    `C${pt(A[0] + fx * 0.55, base)} ${pt(B[0] - ux * k1, B[1] - uy * k1)} ${pt(B[0], B[1])}` +
    `L${pt(C[0], C[1])}` +
    `C${pt(C[0] + ux * ty * 0.55, C[1] + uy * ty * 0.55)} ${pt(D[0] - tx * 0.55, crest)} ${pt(D[0], D[1])}` +
    `L${pt(D2[0], D2[1])}` +
    `C${pt(D2[0] + txr * 0.55, crest)} ${pt(C2[0] - vx * tyr * 0.55, C2[1] - vy * tyr * 0.55)} ${pt(C2[0], C2[1])}` +
    `L${pt(B2[0], B2[1])}` +
    `C${pt(B2[0] + vx * k2, B2[1] + vy * k2)} ${pt(A2[0] - fxr * 0.55, base)} ${pt(A2[0], A2[1])}`;

  const endAt = Math.max(g.to, A2[0]);
  const line = `M${pt(Math.min(g.from, A[0]), base)}L${pt(A[0], base)}${arch}L${pt(endAt, base)}`;
  // The line fades out at its end only when the arch isn't sitting there.
  const fadeOut = A2[0] < g.to - g.fadeOut ? g.fadeOut : 0;
  // The chosen tab's own raised surface: everything inside the arch, down
  // to the bar's bottom edge.
  const tab = `M${pt(A[0], base)}${arch}L${pt(A2[0], g.thickness)}L${pt(A[0], g.thickness)}Z`;
  return { line, tab, endAt, fadeOut };
}

/**
 * Only kindly's own Settings → Accessibility → Reduce motion stops the glide.
 * A phone's system-wide "remove animations" used to stop it too, which made
 * the bar look broken; a small sliding indicator is not the kind of motion
 * that setting is for, and the old sliding pill never honoured it either.
 */
function prefersStill(): boolean {
  if (typeof window === 'undefined') return true;
  return document.documentElement.dataset.motion === 'reduce';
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
  const { line, tab, endAt, fadeOut } = paths(geometry, at.value, at.speed, vertical, shown.value);

  const size = vertical
    ? { width: geometry.thickness, height: geometry.length }
    : { width: geometry.length, height: geometry.thickness };
  const span = Math.max(1, geometry.length);
  const a = geometry.from / span;
  const end = endAt / span;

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
          <stop offset={Math.max(0, a)} stopColor="rgb(var(--k-nav-accent))" stopOpacity={geometry.fadeIn ? 0 : 1} />
          <stop offset={Math.min(1, a + geometry.fadeIn / span)} stopColor="rgb(var(--k-nav-accent))" stopOpacity={1} />
          <stop offset={Math.max(0, end - fadeOut / span)} stopColor="rgb(var(--k-nav-accent))" stopOpacity={1} />
          <stop offset={Math.min(1, end)} stopColor="rgb(var(--k-nav-accent))" stopOpacity={fadeOut ? 0 : 1} />
        </linearGradient>
        {/* The tab's surface: lit from the top, like the bar's own sheen. */}
        <linearGradient id={`t${id}`} x1={vertical ? '1' : '0'} y1="0" x2="0" y2={vertical ? '0' : '1'}>
          <stop offset="0" stopColor="var(--k-nav-tab-top)" />
          <stop offset="1" stopColor="var(--k-nav-tab-bottom)" />
        </linearGradient>
        <clipPath id={`c${id}`}>
          <rect width={size.width} height={size.height} rx={geometry.thickness / 2} />
        </clipPath>
      </defs>
      <path d={tab} fill={`url(#t${id})`} opacity={shown.value} clipPath={`url(#c${id})`} />
      <path
        d={line}
        fill="none"
        stroke={`url(#l${id})`}
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
