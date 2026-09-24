/*
 * kindly service worker.
 *
 * Hand-written rather than generated, because the caching rules here are a
 * product decision as much as a performance one.
 *
 * What it caches — an ALLOWLIST, nothing else:
 *   - /_next/static/*  (content-hashed build files: a new build gets new names)
 *   - /icons/*, the manifest, and the /offline page
 * so an installed kindly opens instantly and survives a dropped connection.
 *
 * Everything else goes straight to the network, untouched. That includes HTML
 * documents, /api/*, and — the one v1 got wrong — the React Server Component
 * payloads Next.js fetches on every in-app navigation (`/feed?_rsc=…`). Those
 * are per-viewer pages in another format. v1 cached them cache-first, so
 * tapping around served stale feeds, deleted posts and old settings, broke
 * navigation after a deploy, and kept one account's pages in the cache of a
 * shared device.
 */

// Bumping the version deletes every older cache on activation: v1's
// per-viewer payloads, v2's stale copies of earlier icons, and v3's manifest
// from before the PNG app icons.
const VERSION = 'kindly-v5';
const SHELL = [
  '/offline',
  '/icons/kindly-swirl.svg',
  '/icons/icon-192.png',
  '/icons/apple-touch-icon.png',
  '/manifest.webmanifest',
];

function isCacheable(url) {
  return (
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname === '/manifest.webmanifest' ||
    url.pathname === '/offline'
  );
}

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
  // Same-origin only. Never touch Spotify embeds or anything third-party.
  if (url.origin !== self.location.origin) return;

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

  // Not on the allowlist (pages, RSC payloads, /api, media): leave it alone.
  if (!isCacheable(url) || url.searchParams.has('_rsc') || request.headers.get('RSC')) return;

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

/*
 * Notifications (Web Push). The server sends { title, body, url, tag }; this
 * shows it with the app's icon, and a tap focuses an open kindly window on
 * that page (or opens one). A `tag` replaces the previous notification for
 * the same thread instead of stacking a pile of them.
 */
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: 'kindly', body: event.data ? event.data.text() : '' };
  }
  const title = data.title || 'kindly';
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || '',
      icon: '/icons/icon-192.png',
      badge: '/icons/favicon-32.png',
      tag: data.tag,
      renotify: Boolean(data.tag),
      requireInteraction: Boolean(data.call),
      vibrate: data.call ? [300, 200, 300, 200, 300] : [80],
      data: { url: data.url || '/feed' },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL((event.notification.data && event.notification.data.url) || '/feed', self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      for (const w of windows) {
        if (new URL(w.url).origin === self.location.origin && 'focus' in w) {
          return w.focus().then(() => ('navigate' in w ? w.navigate(target) : undefined));
        }
      }
      return self.clients.openWindow(target);
    })
  );
});
