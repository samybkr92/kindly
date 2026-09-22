'use client';

import { useEffect } from 'react';

/**
 * Registers the service worker so kindly is installable via "Add to Home
 * Screen" on Android and iOS, with no app store involved.
 *
 * Registration waits for `load` so it never competes with the first paint, and
 * every failure is swallowed — a browser with service workers disabled or
 * blocked (private windows, some enterprise profiles) must still get a fully
 * working app.
 */
export function PWARegister() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    if (process.env.NODE_ENV !== 'production') return;

    const register = () => {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
        /* Offline support is a bonus, never a requirement. */
      });
    };

    if (document.readyState === 'complete') {
      register();
      return;
    }

    window.addEventListener('load', register);
    return () => window.removeEventListener('load', register);
  }, []);

  return null;
}
