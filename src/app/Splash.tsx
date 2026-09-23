'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LOGO_GROUND, MOTIF_PATH } from '@/components/Logo';

const HOLD_MS = 2600;
const EXIT_MS = 480;
const SEEN_KEY = 'kindly:splash-seen';
const WORD = 'kindly';

/**
 * Launch animation, in the shape of Instagram's and Facebook's: the logo's
 * own mouse-grey ground, the black motif centre stage, then straight into the
 * app. No glow, no tint, no accent colour.
 *
 *   120ms   the motif swirls in — spinning into place from small and out of
 *           focus, with a slight overshoot so it lands rather than appears
 *   620ms   "kindly" rises in a letter at a time
 *   2120ms  everything zooms through and dissolves into the app
 *
 * It prefetches the destination at once, so the wait is spent loading; plays
 * once per session (cold start only, like a native app); and collapses to a
 * still frame under prefers-reduced-motion while still routing on time.
 */
export function Splash({ next }: { next: string }) {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    router.prefetch(next);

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

    const exit = setTimeout(() => setLeaving(true), HOLD_MS - EXIT_MS);
    const go = setTimeout(() => router.replace(next), HOLD_MS);
    return () => {
      clearTimeout(exit);
      clearTimeout(go);
    };
  }, [router, next]);

  return (
    <main
      className={`k-splash fixed inset-0 z-50 flex items-center justify-center overflow-hidden
                  ${leaving ? 'k-splash-leaving' : ''}`}
      style={{ background: LOGO_GROUND }}
      aria-label="kindly"
    >
      <div className="k-splash-stage relative flex flex-col items-center">
        <svg width="128" height="128" viewBox="0 0 100 100" className="k-splash-mark" aria-hidden>
          <path d={MOTIF_PATH} fill="#000000" />
        </svg>

        <span
          className="mt-5 flex text-[30px] font-bold tracking-[-0.035em] text-black"
          aria-hidden
        >
          {WORD.split('').map((ch, i) => (
            <span
              key={i}
              className="k-splash-letter"
              style={{ animationDelay: `${620 + i * 55}ms` }}
            >
              {ch}
            </span>
          ))}
        </span>
      </div>

      {/* Announced once for screen readers; the animation itself is decorative. */}
      <span className="sr-only" role="status">
        Loading kindly
      </span>
    </main>
  );
}
