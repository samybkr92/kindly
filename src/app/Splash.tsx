'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

const HOLD_MS = 3000;
const SEEN_KEY = 'kindly:splash-seen';

/**
 * Launch animation.
 *
 * The mark draws itself rather than fading in — stroke-dashoffset animated to
 * zero, so the k is written the way it would be by hand. That takes ~1.4s, the
 * wordmark follows, everything holds, then the screen fades out at 3s.
 *
 * Two things this does deliberately:
 *  - prefetches the destination immediately, so the three seconds are spent
 *    loading rather than just waiting and the handoff is instant
 *  - collapses to a static mark under prefers-reduced-motion, and still routes
 *    on time; a splash that traps someone who cannot tolerate motion is worse
 *    than no splash at all
 */
export function Splash({ next }: { next: string }) {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    // Warm the destination while the animation plays.
    router.prefetch(next);

    // Cold start only, the way a native app behaves. Landing on '/' again in
    // the same session — back button, re-opening the tab, a redirect — skips
    // the animation entirely. Paying three seconds on every open is the single
    // biggest thing that makes an app feel slow.
    let seen = false;
    try {
      seen = sessionStorage.getItem(SEEN_KEY) === '1';
      sessionStorage.setItem(SEEN_KEY, '1');
    } catch {
      // Private mode or blocked storage: fall through and show it.
    }

    if (seen) {
      router.replace(next);
      return;
    }

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fadeAt = reduced ? HOLD_MS - 100 : HOLD_MS - 420;

    const fade = setTimeout(() => setLeaving(true), fadeAt);
    const go = setTimeout(() => router.replace(next), HOLD_MS);

    return () => {
      clearTimeout(fade);
      clearTimeout(go);
    };
  }, [router, next]);

  return (
    <main
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-black
                  transition-opacity duration-[420ms] ease-out
                  ${leaving ? 'opacity-0' : 'opacity-100'}`}
      aria-label="kindly"
    >
      <svg
        width="96"
        height="96"
        viewBox="0 0 48 48"
        fill="none"
        className="k-splash-mark"
        role="img"
        aria-label="kindly"
      >
        <g stroke="#F5F2EE" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round">
          <path
            className="k-stroke k-stroke-1"
            d="M24.4 7.4C22.3 7.9 21.3 9.2 20.9 11.1C19.6 19.1 18.7 28.4 18.2 38.6"
          />
          <path
            className="k-stroke k-stroke-2"
            d="M34.2 18.2C29 20.7 23.2 24.7 18.9 28.4C23.1 30.2 28.5 33.8 32.8 38.6"
          />
        </g>
      </svg>

      <span className="k-splash-word mt-4 font-display text-2xl font-medium tracking-tight text-[#F5F2EE]">
        kindly
      </span>

      {/* Announced once for screen readers; the animation itself is decorative. */}
      <span className="sr-only" role="status">
        Loading kindly
      </span>
    </main>
  );
}
