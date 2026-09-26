'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { KindlyMark } from '@/components/Logo';

const HOLD_MS = 1250;
const EXIT_MS = 360;

/**
 * Launch animation, in the shape of Instagram's and Facebook's: black ground,
 * the grey glass swirl centre stage, then straight into the app. No glow, no
 * tint, no accent colour.
 *
 *    40ms   the motif swirls in — spinning into place from small and out of
 *           focus, with a slight overshoot so it lands rather than appears
 *   220ms   the mark settles into the centre with a soft light sweep
 *   920ms   everything dissolves into the app
 *
 * Quick on purpose (about a second): it was 2.6s, and a launch screen that
 * long reads as a slow app. It prefetches the destination at once, so the
 * wait is spent loading; it plays on every entry and collapses to a still frame
 * under prefers-reduced-motion while still routing on time.
 */
export function Splash({ next }: { next: string }) {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    router.prefetch(next);

    const exit = setTimeout(() => setLeaving(true), HOLD_MS - EXIT_MS);
    const go = setTimeout(() => router.replace(next), HOLD_MS);
    return () => {
      clearTimeout(exit);
      clearTimeout(go);
    };
  }, [router, next]);

  return (
    <main
      className={`k-splash fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-black
                  ${leaving ? 'k-splash-leaving' : ''}`}
      aria-label="kindly"
    >
      <div className="k-splash-stage absolute inset-0 grid place-items-center">
        <KindlyMark size={174} className="k-splash-mark" />
      </div>

      {/* Announced once for screen readers; the animation itself is decorative. */}
      <span className="sr-only" role="status">
        Loading kindly
      </span>
    </main>
  );
}
