'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { KindlyMark } from '@/components/Logo';

const HOLD_MS = 1250;
const EXIT_MS = 360;
const SEEN_KEY = 'kindly:splash-seen';

const WORD = 'kindly';

/**
 * Launch animation, in the shape of Instagram's and Facebook's: black ground,
 * the grey glass swirl centre stage, then straight into the app. No glow, no
 * tint, no accent colour.
 *
 *    40ms   the motif swirls in — spinning into place from small and out of
 *           focus, with a slight overshoot so it lands rather than appears
 *   260ms   "kindly" rises in a letter at a time
 *   890ms   everything zooms through and dissolves into the app
 *
 * Quick on purpose (about a second): it was 2.6s, and a launch screen that
 * long reads as a slow app. It prefetches the destination at once, so the
 * wait is spent loading; plays once, then a cookie lets the server send later
 * launches (for six hours) straight to the app without it; and collapses to a
 * still frame under prefers-reduced-motion while still routing on time.
 */
export function Splash({ next, cookie }: { next: string; /** Set so the server can skip this next time. */ cookie: string }) {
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
    document.cookie = `${cookie}=1; Max-Age=21600; Path=/; SameSite=Lax`;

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
  }, [router, next, cookie]);

  return (
    <main
      className={`k-splash fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-black
                  ${leaving ? 'k-splash-leaving' : ''}`}
      aria-label="kindly"
    >
      <div className="k-splash-stage relative flex flex-col items-center">
        <KindlyMark size={156} className="k-splash-mark" />

        <span
          className="mt-3 flex text-[30px] font-bold tracking-[-0.035em] text-[#9E9E9E]"
          aria-hidden
        >
          {WORD.split('').map((ch, i) => (
            <span
              key={i}
              className="k-splash-letter"
              style={{ animationDelay: `${260 + i * 40}ms` }}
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
