// Offline cache so the app (and crisis info) work without a connection.
const CACHE = 'struggle-v15';
const FILES = ['./', './index.html', './styles.css', './app.js', './manifest.json', './icon.svg',
  './icon-180.png', './icon-192.png', './icon-512.png', './privacy.html'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
