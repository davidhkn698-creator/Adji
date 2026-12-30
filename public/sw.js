/**
 * Service Worker for ADJI (100% Offline-First Installable PWA)
 * Pre-caches index.html, manifest, images, AND every Vite-built JS/CSS bundle
 * (injected automatically by vite.config.js at build time) so launching the
 * installed app on Android works completely offline from the very first launch!
 */
const CACHE_NAME = 'adji-offline-dev';

const CORE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/adji-cover.jpg',
  '/adji-icon-180.png',
  '/adji-icon-192.png',
  '/adji-icon-512.png',
  '/benin-flag.png',
  '/mode-apprenti-emblem.png',
  '/mode-ancien-emblem.png',
  '/mode-roi-emblem.png',
  '/mode-duel-emblem.svg',
  '/mode-online-emblem.svg',
  '/mode-chrono-emblem.svg',
  '/seed-drop.wav',
  '/seed-capture.wav',
  '/seed-pickup.mp3',
  '/ambience-drums-night.mp3',
  '/ambience-kalimba-loop.wav',
/* __INJECT_ASSETS__ */
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.all(
          CORE_ASSETS.map((url) =>
            cache.add(url).catch(() => {
              // Ignore individual missing dev asset so install never aborts
            })
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Never intercept PeerJS / WebRTC online multiplayer signaling
  if (url.hostname.includes('peerjs') || url.hostname.includes('0.peerjs.com')) {
    return;
  }

  // App launch / navigation: serve cached shell instantly when offline
  if (req.mode === 'navigate') {
    event.respondWith(
      caches.match('/index.html', { ignoreSearch: true }).then((cached) => {
        const net = fetch(req)
          .then((res) => {
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy));
            }
            return res;
          })
          .catch(() => cached || caches.match('/'));
        return navigator.onLine ? net : cached || net;
      })
    );
    return;
  }

  const isSameOrigin = url.origin === self.location.origin;
  const isFont =
    url.hostname.includes('fonts.googleapis.com') ||
    url.hostname.includes('fonts.gstatic.com');

  if (isSameOrigin || isFont) {
    event.respondWith(
      caches.match(req, { ignoreSearch: true }).then((cached) => {
        if (cached) {
          // Silently update in background when online
          fetch(req)
            .then((fresh) => {
              if (fresh && fresh.ok) {
                caches.open(CACHE_NAME).then((cache) => cache.put(req, fresh));
              }
            })
            .catch(() => {});
          return cached;
        }
        return fetch(req)
          .then((res) => {
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
            }
            return res;
          })
          .catch(() => {
            if (req.destination === 'document') return caches.match('/index.html');
            return new Response('', { status: 503, statusText: 'Offline' });
          });
      })
    );
  }
});
