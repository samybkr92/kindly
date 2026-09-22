/*
 * kindly service worker.
 *
 * Hand-written rather than generated, because the caching rules here are a
 * product decision as much as a performance one.
 *
 * What it caches: static assets, so an installed kindly opens instantly and
 * survives a dropped connection.
 *
 * What it deliberately does NOT cache:
 *   - any /api/ request, including the SSE message stream
 *   - any HTML document
 * Both are per-viewer and authorisation-dependent. A cached page or API
 * response could be served to a different account on a shared device, or keep
 * showing content from someone who has since been blocked.
 */

const VERSION = 'kindly-v1';
const SHELL = [
  '/offline',
  '/icons/kindly-icon.svg',
  '/icons/kindly-mark.svg',
  '/manifest.webmanifest',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Same-origin only. Never touch Spotify embeds or the media bucket.
  if (url.origin !== self.location.origin) return;

  // Authorisation-dependent: must always hit the network.
  if (url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    // Network-first, falling back to an offline page — never to a cached
    // document, which could belong to a different signed-in account.
    event.respondWith(
      fetch(request).catch(() =>
        caches.match('/offline').then((r) => r ?? new Response('Offline', { status: 503 }))
      )
    );
    return;
  }

  // Static assets: cache-first, refreshed in the background.
  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(VERSION).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);

      return cached ?? network;
    })
  );
});
