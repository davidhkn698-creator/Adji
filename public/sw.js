/**
 * Service Worker for ADJI (Offline-first PWA)
 * Caches the entire game shell, assets, images, and built JS/CSS so
 * Solo (IA) & 2 Joueurs Local work 100% offline.
 * Online P2P multiplayer (PeerJS) naturally bypasses the cache.
 */
const CACHE_NAME = 'adji-offline-v1';

const CORE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/adji-cover.jpg',
  '/benin-flag.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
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

  // Only handle GET requests
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Never intercept PeerJS / WebRTC signaling or non-http requests
  if (
    url.protocol !== 'http:' && url.protocol !== 'https:'
  ) {
    return;
  }
  if (
    url.hostname.includes('peerjs') ||
    url.hostname.includes('0.peerjs.com')
  ) {
    return;
  }

  // Navigation requests (index.html): network first, fallback to cached shell
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy));
          return res;
        })
        .catch(() => caches.match('/index.html').then((r) => r || caches.match('/')))
    );
    return;
  }

  // Same-origin assets (JS, CSS, images) & Google Fonts: cache first, then network & store
  const isSameOrigin = url.origin === self.location.origin;
  const isFont =
    url.hostname.includes('fonts.googleapis.com') ||
    url.hostname.includes('fonts.gstatic.com');

  if (isSameOrigin || isFont) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) {
          // Refresh in background silently when online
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
            return undefined;
          });
      })
    );
  }
});
