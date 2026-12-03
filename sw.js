// Service worker minimal : réseau d'abord, cache en secours (l'app s'ouvre hors-ligne).
const CACHE = 'fragnance-v5';
const PHOTOS = 'fragnance-photos'; // photos des notes : gardées d'une version à l'autre
const SHELL = ['./', 'index.html', 'css/style.css', 'js/app.js', 'js/detector.js', 'js/identify.js',
  'js/notes.js', 'js/perfumes.js', 'js/tracker.js', 'js/bigdb.js', 'manifest.webmanifest', 'icons/icon.svg'];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL))));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== PHOTOS).map((k) => caches.delete(k))))));

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.hostname === 'api.anthropic.com') return;
  // Photos et fiches Wikipédia : cache d'abord (elles ne changent pas), réseau sinon.
  if (url.hostname === 'upload.wikimedia.org' || url.hostname === 'en.wikipedia.org') {
    e.respondWith(caches.open(PHOTOS).then((c) => c.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      if (res.ok || res.type === 'opaque') c.put(e.request, res.clone());
      return res;
    }))));
    return;
  }
  e.respondWith(fetch(e.request).then((res) => {
    if (res.ok && (url.origin === location.origin || url.hostname === 'cdn.jsdelivr.net')) {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
    }
    return res;
  }).catch(() => caches.match(e.request)));
});
