// Service Worker — Vinilos PWA
const APP_VERSION = '15.13';
const CACHE = 'vinilos-v' + APP_VERSION;
const MEDIA_CACHE = 'vinilos-media-v1';
const MEDIA_MAX_ENTRIES = 90;
const MEDIA_IMAGE_HOSTS = new Set([
  'upload.wikimedia.org',
  'en.wikipedia.org',
  'thumb.wikimedia.org',
  'raw.githubusercontent.com',
  'i.discogs.com'
]);
const PRECACHE = [
  './manifest.json',
  './IMG/wrapped/wrapped-cover-bg.webp',
  './IMG/wrapped/wrapped-archetype-night.webp',
  './IMG/wrapped/wrapped-archetype-ritual.webp',
  './IMG/wrapped/wrapped-archetype-duo.webp'
];

function isCacheableMedia(req, url) {
  if (req.method !== 'GET') return false;
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') return true;
  if (req.destination === 'image' && (MEDIA_IMAGE_HOSTS.has(url.hostname) || url.hostname.endsWith('.mzstatic.com'))) return true;
  return false;
}

async function trimMediaCache(cache) {
  try {
    const keys = await cache.keys();
    if (keys.length > MEDIA_MAX_ENTRIES) {
      await Promise.all(keys.slice(0, keys.length - MEDIA_MAX_ENTRIES).map(k => cache.delete(k)));
    }
  } catch (_) {}
}

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(PRECACHE)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE && k !== MEDIA_CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) {
    if (!isCacheableMedia(e.request, url)) return;
    e.respondWith(
      caches.open(MEDIA_CACHE).then(async cache => {
        const cached = await cache.match(e.request);
        if (cached) return cached;
        const res = await fetch(e.request);
        if (res && (res.ok || res.type === 'opaque')) {
          cache.put(e.request, res.clone()).then(() => trimMediaCache(cache)).catch(() => {});
        }
        return res;
      })
    );
    return;
  }
  const isHTML = e.request.mode === 'navigate' ||
                 url.pathname.endsWith('.html') ||
                 url.pathname === '/' ||
                 url.pathname.endsWith('/');

  // NFC tag: #play= in hash
  if (isHTML && url.hash && url.hash.startsWith('#play=')) {
    const playId = url.hash.replace('#play=', '');
    e.respondWith(
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clients => {
        const existing = clients.find(c => c.visibilityState === 'visible') || clients[0];
        if (existing) {
          // App already open — send message and focus it
          existing.postMessage({ type: 'NFC_PLAY', playId });
          existing.focus().catch(() => {});
          // Return a redirect to the app without the hash so no reload happens
          return Response.redirect(url.origin + url.pathname, 302);
        }
        // No open client — let it load normally, checkNfcParam will handle the hash
        return fetch(e.request)
          .then(res => { caches.open(CACHE).then(c => c.put(url.origin + url.pathname, res.clone())); return res; })
          .catch(() => caches.match(url.origin + url.pathname) || caches.match('./index.html'));
      })
    );
    return;
  }

  if (isHTML) {
    e.respondWith(
      fetch(e.request)
        .then(res => {
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone));
          return res;
        })
        .catch(() => caches.match(e.request) || caches.match('./index.html'))
    );
  } else if (url.pathname.includes('/IMG/shelf/')) {
    e.respondWith(
      caches.open(CACHE).then(async cache => {
        const cached = await cache.match(e.request);
        if (cached) return cached;
        const res = await fetch(e.request);
        if (res && res.ok) cache.put(e.request, res.clone()).catch(() => {});
        return res;
      })
    );
  } else {
    e.respondWith(
      caches.match(e.request).then(cached => cached || fetch(e.request))
    );
  }
});

self.addEventListener('message', e => {
  if (e.data === 'skipWaiting') self.skipWaiting();
});
