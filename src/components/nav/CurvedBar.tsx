'use client';

import { useEffect, useId, useRef, useState } from 'react';

/**
 * The nav bar's shape: a pill whose outer edge rises into a smooth hill over
 * the chosen tab, and the hill glides to a new tab when you pick one (it
 * flattens a little while it travels, like something liquid, then settles).
 *
 * One outline is computed for the whole bar, so the hill and the pill are a
 * single surface: the mode's glass/paper/black fill, its rim, its shadow,
 * and a fine accent line along the crest.
 */

export interface BarGeometry {
  /** Along the bar (px). */
  length: number;
  /** Across the bar, without the hill (px). */
  thickness: number;
  /** How far the hill rises (px). */
  rise: number;
  /** Flat top of the hill, each side of its centre (px). */
  plateau: number;
  /** The curve from the bar's edge up to the flat top (px). */
  shoulder: number;
}

type Pt = [number, number];

function hill(d: number, plateau: number, shoulder: number): number {
  if (d <= plateau) return 1;
  if (d >= plateau + shoulder) return 0;
  return 0.5 * (1 + Math.cos((Math.PI * (d - plateau)) / shoulder));
}

/**
 * Points along the bar in (u, v): u runs along it, v across; v = 0 is the
 * top of a full hill, v = rise the plain edge, v = rise + thickness the far
 * edge. The rounded ends are sampled by angle so they stay perfectly round.
 */
function outline(g: BarGeometry, center: number, lift: number): { edge: Pt[]; far: Pt[]; crest: Pt[] } {
  const { length: L, thickness: T, rise: B, plateau, shoulder } = g;
  const R = T / 2;
  const us: number[] = [];
  const CAP = 14;
  for (let i = 0; i <= CAP; i++) us.push(R - R * Math.cos((Math.PI / 2) * (i / CAP)));
  for (let u = R + 2; u < L - R; u += 2) us.push(u);
  for (let i = CAP; i >= 0; i--) us.push(L - R + R * Math.cos((Math.PI / 2) * (i / CAP)));

  const inset = (u: number) => {
    if (u < R) return R - Math.sqrt(Math.max(0, R * R - (R - u) ** 2));
    if (u > L - R) return R - Math.sqrt(Math.max(0, R * R - (u - (L - R)) ** 2));
    return 0;
  };

  const edge: Pt[] = [];
  const far: Pt[] = [];
  const crest: Pt[] = [];
  for (const u of us) {
    const h = lift * hill(Math.abs(u - center), plateau, shoulder);
    const top = B + inset(u) - B * h;
    edge.push([u, top]);
    far.push([u, B + T - inset(u)]);
    if (h > 0.04) crest.push([u, top]);
  }
  return { edge, far, crest };
}

const f = (n: number) => Math.round(n * 10) / 10;

export function barPaths(g: BarGeometry, center: number, lift: number, vertical: boolean) {
  const { edge, far, crest } = outline(g, center, lift);
  const W = g.rise + g.thickness;
  // Vertical bars (the rail) rise to the right: x = W - v, y = u.
  const map = ([u, v]: Pt): Pt => (vertical ? [W - v, u] : [u, v]);
  const line = (pts: Pt[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${f(map(p)[0])} ${f(map(p)[1])}`).join('');
  const body = `${line(edge)}${line([...far].reverse()).replace(/^M/, 'L')}Z`;
  return { body, crest: crest.length > 1 ? line(crest) : '' };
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
 * overshoot), reporting how fast it is moving so the hill can flatten a
 * touch in flight.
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
    const K = 190;
    const C = 2 * Math.sqrt(K);
    const step = (now: number) => {
      const dt = Math.min(0.034, (now - last) / 1000);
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

/**
 * Draws the bar: shadow, the filled (and, in grey, frosted) surface clipped
 * to the outline, the rim, and the accent crest. Sits behind the tabs.
 */
export function BarShape({
  geometry,
  center,
  vertical = false,
}: {
  geometry: BarGeometry;
  /** Centre of the chosen tab along the bar, or null when none is. */
  center: number | null;
  vertical?: boolean;
}) {
  const id = useId().replace(/:/g, '');
  // With no tab chosen (Settings on a phone) the hill sinks where it stood.
  const lastCenter = useRef(center ?? geometry.length / 2);
  if (center !== null) lastCenter.current = center;
  const at = useGlide(lastCenter.current);
  const lift = useGlide(center === null ? 0 : 1);
  // In flight the hill sinks by up to a third, then rises as it arrives.
  const flight = Math.min(0.33, at.speed / 2600);
  const { body, crest } = barPaths(geometry, at.value, lift.value * (1 - flight), vertical);
  const W = geometry.rise + geometry.thickness;
  const size = vertical ? { width: W, height: geometry.length } : { width: geometry.length, height: W };

  return (
    <div aria-hidden className="pointer-events-none absolute left-0 top-0" style={size}>
      <svg className="absolute inset-0 overflow-visible" {...size}>
        <defs>
          <filter id={`s${id}`} x="-20%" y="-60%" width="140%" height="220%">
            <feGaussianBlur stdDeviation="11" />
          </filter>
        </defs>
        <path d={body} className="k-bar-shadow" transform={vertical ? 'translate(4 8)' : 'translate(0 9)'} filter={`url(#s${id})`} />
      </svg>
      <div className="k-dock-shape absolute inset-0" style={{ clipPath: `path('${body}')` }} />
      <svg className="absolute inset-0 overflow-visible" {...size}>
        <path d={body} fill="none" stroke="var(--k-dock-border)" strokeWidth={1} />
        {crest && (
          <path
            d={crest}
            fill="none"
            stroke="rgb(var(--k-accent))"
            strokeWidth={2}
            strokeLinecap="round"
            opacity={Math.min(1, lift.value * 1.2)}
          />
        )}
      </svg>
    </div>
  );
}
